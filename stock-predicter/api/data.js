// Live data: Twelve Data (prices), SEC EDGAR (financials, filings), FRED (US CPI).
import { rank } from "../src/match.js";
import { analyse } from "../src/signals.js";

const BIG = "AAPL,MSFT,NVDA,GOOG";
const SEC_UA = process.env.SEC_USER_AGENT || "StockPredicter/1.0 (contact@zorby.de)";
const SEC = {
  headers: {
    "User-Agent": SEC_UA,
    "Accept": "application/json,text/plain,*/*",
  },
};
const RANGE = {
  "1D": ["5min", 78],
  "1W": ["30min", 65],
  "1M": ["1h", 150],
  "1Y": ["1day", 253],
  "5Y": ["1week", 261],
  "10Y": ["1week", 522],
  ALL: ["1month", 5000],
};

const memCache = new Map();
const getCached = (key, maxAgeMs) => {
  const hit = memCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > maxAgeMs) return null;
  return hit.value;
};
const getStale = (key) => memCache.get(key)?.value ?? null;
const setCache = (key, value) => memCache.set(key, { value, ts: Date.now() });

const json = async (url, opts) => {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error(`${new URL(url).host} returned ${r.status}`);
  return r.json();
};

let tickers;
const list = async () => {
  if (!tickers) {
    const res = await json("https://www.sec.gov/files/company_tickers_exchange.json", SEC);
    if (!Array.isArray(res?.data)) throw new Error("SEC ticker list unavailable");
    tickers = res.data;
  }
  return tickers;
};

async function series(symbol, interval, size, cacheMs = 300_000) {
  const key = `series:${symbol}:${interval}:${size}`;
  const fresh = getCached(key, cacheMs);
  if (fresh) return fresh;

  const apiKey = process.env.TWELVEDATA_API_KEY || "";
  const url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${size}&apikey=${encodeURIComponent(apiKey)}`;
  try {
    const d = await json(url);
    if (d.status === "error") throw new Error(d.message || "Twelve Data error");
    setCache(key, d);
    return d;
  } catch (err) {
    const stale = getStale(key);
    if (stale) return stale;
    throw err;
  }
}

const bars = (d) =>
  (d?.values || [])
    .map((v) => ({
      date: String(v.datetime).replace(" ", "T"),
      o: +v.open,
      h: +v.high,
      l: +v.low,
      c: +v.close,
    }))
    .reverse();

async function company(ticker) {
  const row = (await list()).find((r) => r[2] === ticker);
  if (!row) throw new Error("No SEC filer with that ticker");
  const [cik, name, , exchange] = row;
  const id = String(cik).padStart(10, "0");
  const [sub, facts] = await Promise.all([
    json(`https://data.sec.gov/submissions/CIK${id}.json`, SEC),
    json(`https://data.sec.gov/api/xbrl/companyfacts/CIK${id}.json`, SEC),
  ]);
  const annual = (tags, unit = "USD") => {
    const out = {};
    for (const tag of [...tags].reverse()) {
      for (const r of facts.facts?.["us-gaap"]?.[tag]?.units?.[unit] || []) {
        const days = (Date.parse(r.end) - Date.parse(r.start)) / 864e5;
        if (days > 350 && days < 380) out[r.end] = r.val;
      }
    }
    return out;
  };
  const rev = annual(["Revenues", "RevenueFromContractWithCustomerExcludingAssessedTax", "SalesRevenueNet"]);
  const cfo = annual(["NetCashProvidedByUsedInOperatingActivities", "NetCashProvidedByUsedInOperatingActivitiesContinuingOperations"]);
  const capex = annual(["PaymentsToAcquirePropertyPlantAndEquipment", "PaymentsToAcquireProductiveAssets"]);
  const shares = annual(["WeightedAverageNumberOfDilutedSharesOutstanding"], "shares");
  const years = Object.keys(rev)
    .filter((e) => e in cfo && e in capex && e in shares)
    .sort()
    .slice(-12)
    .map((end) => ({ end, rev: rev[end], cfo: cfo[end], capex: capex[end], shares: shares[end] }));
  const f = sub.filings.recent;
  const filings = f.form
    .map((form, i) => ({
      form,
      date: f.filingDate[i],
      items: f.items[i],
      url: `https://www.sec.gov/Archives/edgar/data/${cik}/${f.accessionNumber[i].replaceAll("-", "")}/${f.primaryDocument[i]}`,
    }))
    .filter((x) => x.form === "8-K" && Date.now() - Date.parse(x.date) < 400 * 864e5);
  return { ticker, name, exchange, sector: sub.sicDescription, years, filings };
}

export default async function handler(req, res) {
  const { type, range = "1Y", q = "" } = req.query;
  const ticker = String(req.query.ticker || "").toUpperCase();
  try {
    let body, ttl = 86400;
    if (type === "search") {
      body = rank(await list(), q, (r) => r[2], (r) => r[1]).map(([, name, t, exchange]) => ({
        name,
        ticker: t,
        exchange,
      }));
    } else if (type === "screen") {
      const all = await series(BIG, "1week", 150, 6 * 3600 * 1000);
      const entries = all?.values ? [[ticker || "BIG", all]] : Object.entries(all || {});
      body = {
        rows: entries
          .map(([s, d]) => {
            const b = bars(d);
            const a = b.length >= 2 ? analyse(b) : null;
            return (
              a && {
                ticker: s,
                name: s,
                price: b.at(-1).c,
                change: (b.at(-1).c / b.at(-2).c - 1) * 100,
                cap: 0,
                sector: "",
                ...a,
              }
            );
          })
          .filter(Boolean),
      };
      ttl = 21600;
    } else if (type === "quote") {
      const sym = ticker.replace("-", ".");
      const key = `quote:${sym}`;
      const cached = getCached(key, 15_000);
      if (cached) {
        body = cached;
      } else {
        const apiKey = process.env.TWELVEDATA_API_KEY || "";
        const d = await json(
          `https://api.twelvedata.com/price?symbol=${encodeURIComponent(sym)}&apikey=${encodeURIComponent(apiKey)}`
        );
        if (d.status === "error") {
          const stale = getStale(key);
          if (stale) body = stale;
          else throw new Error(d.message);
        } else {
          body = { price: +d.price };
          setCache(key, body);
        }
      }
      ttl = 15;
    } else if (type === "news") {
      const term = String(q).replace(/[^\w\s&-]/g, "").slice(0, 60) || ticker;
      const d = await json(
        `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(`"${term}" sourcelang:english`)}&mode=ArtList&maxrecords=40&sort=DateDesc&timespan=7d&format=json`
      );
      body = [
        ...new Map(
          (d.articles || []).map((a) => {
            const sd = String(a.seendate || "");
            const date = sd.length >= 8 ? `${sd.slice(6, 8)}/${sd.slice(4, 6)}` : "";
            return [a.title, { title: a.title, url: a.url, source: a.domain, date }];
          })
        ).values(),
      ];
      ttl = 300;
    } else if (type === "company") {
      body = await company(ticker);
      ttl = 3600;
    } else if (type === "prices" && RANGE[range]) {
      body = bars(await series(ticker.replace("-", "."), ...RANGE[range], 120_000));
      ttl = 300;
    } else if (type === "market") {
      const raw = await series("SPY,QQQ,DIA", "1day", 2, 3600 * 1000);
      const entries = raw?.values ? [["SPY", raw]] : Object.entries(raw || {});
      body = entries
        .map(([s, d]) => {
          const b = bars(d);
          if (b.length < 2) return null;
          const [a, c] = [b.at(-2), b.at(-1)];
          return { s, price: c.c, change: (c.c / a.c - 1) * 100 };
        })
        .filter(Boolean);
      ttl = 3600;
    } else if (type === "cpi") {
      const text = await (await fetch("https://fred.stlouisfed.org/graph/fredgraph.csv?id=CPIAUCSL")).text();
      body = text
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((l) => l.split(","))
        .filter(([d, v]) => d && v !== "." && Number.isFinite(+v))
        .map(([d, v]) => [d, +v]);
    } else {
      return res.status(400).json({ error: "Bad request" });
    }
    res.setHeader("Cache-Control", `s-maxage=${ttl}, stale-while-revalidate=${Math.max(60, ttl * 2)}`);
    res.status(200).json(body);
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
}
