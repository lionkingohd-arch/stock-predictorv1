import { useEffect, useState } from "react";
import { Search, Bookmark, Maximize2, Minimize2, CandlestickChart, X } from "lucide-react";
import Chart from "./Chart.jsx";
import Ad from "./Ad.jsx";
import News from "./News.jsx";
import Outlook from "./Outlook.jsx";
import Home from "./Home.jsx";
import Signals from "./Signals.jsx";
import AIForecast from "./AIForecast.jsx";
import { analyse } from "./signals.js";
import { askText } from "./ai.js";
import Hits, { SCENARIOS } from "./Hits.jsx";
import Compare from "./Compare.jsx";
import { Alert } from "./Extras.jsx";
import Predictor from "./Predictor.jsx";
import { G, R, fmt, sign, tone, dateAt, clamp, dcf, cdf } from "./lib.js";

const H = { "1D": 1 / 365, "1W": 7 / 365, "1M": 1 / 12, "1Y": 1, "5Y": 5, "10Y": 10, ALL: 10 };
const TABS = import.meta.env.VITE_PREVIEW ? ["Overview", "Hits and misses", "Compare", "Ask"] : ["Overview", "Hits and misses", "Compare", "Timeline", "Risk", "Ask"];
const YEAR = 31557600000;
const SHOCKS = [["tech", "New technology replaces the product", [-.06, -.03, 0, .005]], ["halt", "Manufacturing halt", [-.02, -.03, .02, 0]], ["trade", "Trade deal loss or tariff squeeze", [-.015, -.05, 0, 0]], ["rate", "Discount rate spike", [0, 0, 0, .03]]];
const ITEMS = { "1.01": "Material agreement signed", "1.02": "Material agreement ended", "1.05": "Cybersecurity incident", "2.01": "Acquisition or disposal completed", "2.02": "Results released", "2.05": "Restructuring or exit costs", "2.06": "Material impairment", "3.01": "Listing rule notice", "4.02": "Earlier financials withdrawn", "5.02": "Leadership change", "7.01": "Investor disclosure", "8.01": "Other material event" };

const cache = new Map();
const EVERY = import.meta.env.VITE_PREVIEW ? 0 : 60000;
function useData(url, every) {
  const [state, set] = useState({ url: null });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (!url) return;
    let live = true, hit = cache.get(url);
    if (!hit || Date.now() - hit.at > 60000) {
      hit = { at: Date.now(), p: fetch(url).then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d; }) };
      cache.set(url, hit);
    }
    const { at } = hit;
    hit.p.then((data) => live && set({ url, data, at }), (e) => { cache.delete(url); if (live) set((old) => (old.url === url && old.data ? old : { url, error: e.message })); });
    return () => { live = false; };
  }, [url, tries]);
  useEffect(() => {
    if (!every || !url) return;
    const id = setInterval(() => { if (!document.hidden) { cache.delete(url); setTries((t) => t + 1); } }, every);
    return () => clearInterval(id);
  }, [url, every]);
  useEffect(() => { if (!url || import.meta.env.VITE_PREVIEW) return; const id = setInterval(() => setTries((n) => n + 1), 60000); return () => clearInterval(id); }, [url]);
  return { ...(state.url === url ? state : {}), retry: () => setTries(tries + 1) };
}
function useStored(key, initial) {
  const [value, set] = useState(() => { try { return JSON.parse(localStorage.getItem(key)) ?? initial; } catch { return initial; } });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked */ } }, [key, value]);
  return [value, set];
}
const WATCH = ["NVDA", "AAPL", "MSFT", "GOOG", "META", "TSLA"];
const fromHash = () => decodeURIComponent(location.hash.slice(1));
const word = (s) => s[0] + s.slice(1).toLowerCase();

export default function App() {
  const [tk, setTk] = useState(fromHash);
  const [tf, setTf] = useState("1Y");
  const [tab, setTab] = useState("Overview");
  const [mode, setMode] = useState(1);
  const [full, setFull] = useState(false);
  const [real, setReal] = useState(false);
  const [find, setFind] = useState("");
  const [scen, setScen] = useState({});
  const [month, setMonth] = useState(6);
  const [watch, setWatch] = useStored("predx-watch", WATCH);
  const [chat, setChat] = useState([]);
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { const f = () => setTk(fromHash()); addEventListener("hashchange", f); return () => removeEventListener("hashchange", f); }, []);
  const open = (t) => { location.hash = t; setTk(t); setFind(""); scrollTo(0, 0); };
  const api = (q) => `/api/data?${q}`, t = encodeURIComponent(tk);
  const [forecasts, setForecasts] = useState({});
  const [hits, setHits] = useState({});
  const [alerts, setAlerts] = useStored("predx-alerts", {});
  const co = useData(tk ? api(`type=company&ticker=${t}`) : null);
  const five = useData(tk ? api(`type=prices&ticker=${t}&range=5Y`) : null);
  const year = useData(tk ? api(`type=prices&ticker=${t}&range=1Y`) : null, EVERY);
  const hist = useData(tk ? api(`type=prices&ticker=${t}&range=${tf}`) : null, EVERY);
  const cpi = useData(real ? api("type=cpi") : null);
  const market = useData(api("type=market"), EVERY);
  const found = useData(find ? api(`type=search&q=${encodeURIComponent(find)}`) : null);

  const bars = year.data || [], price = bars.at(-1)?.c;
  const years = co.data?.years || [], n = years.length - 1;
  const sc = scen[tk] || {};
  const deltas = SHOCKS.map(([k, , d]) => d.map((x) => (x * (sc[k] || 0)) / 100));
  const inputs = (i) => {
    const y = years[i], f = years[Math.max(0, i - 3)], span = (Date.parse(y.end) - Date.parse(f.end)) / YEAR || 1;
    return [clamp((y.rev / f.rev) ** (1 / span) - 1, -.1, .2), y.cfo / y.rev, y.capex / y.rev, .1];
  };
  const levers = (i, ds) => ds.reduce((l, d) => l.map((x, j) => x + d[j]), inputs(i));
  const valueAt = (i, ds) => (i >= 1 && years[i].cfo > years[i].capex ? dcf(years[i].rev / years[i].shares, levers(i, ds)) : null);
  const fair = n >= 1 ? valueAt(n, deltas) : null;

  const recent = bars.filter((b) => Date.parse(bars.at(-1).date) - Date.parse(b.date) <= YEAR);
  const rets = recent.slice(1).map((b, i) => Math.log(b.c / recent[i].c));
  const vol = rets.length > 20 ? Math.sqrt(rets.reduce((s, r) => s + r * r, 0) / ((Date.parse(recent.at(-1).date) - Date.parse(recent[0].date)) / YEAR)) : null;
  const events = (co.data?.filings || []).map((f) => {
    const codes = f.items.split(","), i = bars.findIndex((b) => b.date.slice(0, 10) >= f.date);
    return { ...f, codes, title: codes.map((c) => ITEMS[c]).filter(Boolean).join("; "), pct: i > 0 ? (bars[i].c / bars[i - 1].c - 1) * 100 : null };
  }).filter((f) => f.title && Date.now() - Date.parse(f.date) < YEAR);
  const due = events.filter((e) => e.codes.includes("2.02")).map((e) => (Date.parse(e.date) + 364 * 864e5 - Date.now()) / YEAR).filter((d) => d > 0 && d <= month / 12).sort((a, b) => a - b);

  let parts = [], score = null;
  if (n >= 1) {
    const [g, m, cx] = inputs(n);
    parts = [["Slow or falling revenue (up to 40)", clamp((.05 - g) * 300, 0, 40)], ["Thin free cash flow (up to 40)", clamp((.08 - (m - cx)) * 400, 0, 40)], ["Restructuring, impairment, listing or restatement filings (up to 20)", Math.min(20, 10 * events.filter((e) => e.codes.some((c) => ["2.05", "2.06", "3.01", "4.02"].includes(c))).length)]];
    score = Math.round(parts.reduce((s, p) => s + p[1], 0));
  }

  const adj = (years_) => {
    if (!real || !cpi.data) return 1;
    const latest = cpi.data.at(-1)[1];
    if (years_ > 0) return (latest / cpi.data.at(-13)[1]) ** -years_;
    const when = Date.now() + years_ * YEAR;
    return latest / (cpi.data.findLast(([d]) => Date.parse(d) <= when) || cpi.data[0])[1];
  };
  const sig = analyse(five.data), ai = forecasts[tk];
  const knots = ai?.targets && [[0, price], [1 / 52, +ai.targets["1w"]], [1 / 12, +ai.targets["1m"]], [.25, +ai.targets["3m"]], [.5, +ai.targets["6m"]]].filter((k) => k[1] > 0);
  const [sim, jumpy] = [hits[tk] || {}, Math.min(2, Math.max(.5, (vol || .3) / .3))];
  const shock = (SCENARIOS.reduce((s, [k, , w]) => s + ((sim[k] || 0) / 100) * w, 0) / 100) * jumpy;
  const base = (T) => {
    if (!knots) return sig ? price * (1 + (sig.drift * Math.min(T * 52, 52)) / 13) : price;
    const i = knots.findIndex((k) => k[0] >= T);
    if (i <= 0) return i === 0 ? knots[0][1] : knots.at(-1)[1];
    const [a, b] = [knots[i - 1], knots[i]];
    return a[1] + ((b[1] - a[1]) * (T - a[0])) / (b[0] - a[0]);
  };
  const path = (T) => base(T) * (1 - shock * Math.min(1, T * 12) * (1 - .5 * clamp((T - .25) / .75, 0, 1)));
  // One plausible day-to-day shape, seeded per stock so it does not jump around.
  let seed = [...(tk + tf)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), sum = 0;
  const walk = Array.from({ length: 24 }, () => (sum += ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296 - .5) * 2 * (vol || .3) * Math.sqrt(Math.min(H[tf], 1) / 24)));
  const wiggle = walk.map((w, i) => Math.max(-.5, w - (sum * (i + 1)) / 24));
  let pts = null;
  if (hist.data?.length && price) {
    const h = hist.data, len = h.length;
    const past = Array.from({ length: 49 }, (_, i) => {
      const a = Math.min(len - 1, Math.floor((i * len) / 49)), s = h.slice(a, Math.max(a + 1, Math.floor(((i + 1) * len) / 49)));
      const x = (i * (len - 1)) / 48, lo = Math.floor(x), val = len < 49 ? h[lo].c + (h[Math.ceil(x)].c - h[lo].c) * (x - lo) : s.at(-1).c;
      const end = Date.parse(s.at(-1).date), T = (end - Date.now()) / YEAR, d = adj(T);
      const known = years.filter((y) => Date.parse(y.end) + 75 * 864e5 <= end).length - 1, v = valueAt(known, []);
      return { t: T, o: s[0].o * d, h: Math.max(...s.map((b) => b.h)) * d, l: Math.min(...s.map((b) => b.l)) * d, c: val * d, price: val * d, iv: v === null ? null : v * d, fc: null, band: 0 };
    });
    const ahead = !vol ? [] : Array.from({ length: 24 }, (_, i) => {
      const T = ((i + 1) / 24) * H[tf], d = adj(T), fc = path(T) * d * (1 + wiggle[i]);
      return { t: T, price: null, iv: fair === null ? null : fair * d, fc, band: fc * Math.min(.9, vol * Math.sqrt(T)) };
    });
    if (ahead.length) past[48].fc = past[48].price;
    pts = [...past, ...ahead];
  }

  const ref = tf === "1D" ? bars.at(-2)?.c : hist.data?.[0]?.c;
  const send = async () => {
    const question = ask.trim();
    if (!question || busy) return;
    setBusy(true); setAsk("");
    let answer;
    try { answer = await askText(`Question about ${co.data.name} (${tk}): ${question}\nOur data: last price ${price} on ${bars.at(-1).date}. Search the web for current facts and answer briefly in plain text.`); }
    catch (e) { answer = `No answer: ${e.message}`; }
    setChat((old) => [...old, { tk, question, answer }]); setBusy(false);
  };

  const pill = (on) => "flex-1 sm:flex-none min-h-10 px-1 sm:px-3 text-sm font-semibold whitespace-nowrap border-b-2 " + (on ? "border-current" : "border-transparent opacity-60");
  const row = "flex justify-between gap-3 py-2 border-b";
  const error = co.error || year.error || hist.error;
  const money = (x) => (x < 0 ? "−$" : "$") + (Math.abs(x) / 1e9).toFixed(2) + "B";
  const close = bars.at(-1)?.date.slice(0, 10);
  const day = close && new Date(close).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const stale = close && Date.now() - Date.parse(close) > 4 * 864e5;

  return (
    <div className="min-h-dvh bg-white text-neutral-900 flex flex-col">
      <div className="flex gap-5 overflow-x-auto whitespace-nowrap bg-neutral-900 text-white text-sm px-4 py-1.5">
        {market.data?.map((m) => <span key={m.s}>{m.s} <b>{m.price.toLocaleString("en-US")}</b> <span style={tone(m.change)}>{m.change.toFixed(2)}%</span></span>)}
        {market.error && <span>Market strip unavailable</span>}
      </div>
      <header className="sticky top-0 z-30 bg-neutral-900 text-white">
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 py-3">
            <button onClick={() => open("")} className="font-serif text-2xl font-bold whitespace-nowrap text-left">Stock Predicter</button>
            <div className="relative flex-1 sm:max-w-xl sm:ml-auto">
              <input type="search" aria-label="Search by company or ticker" placeholder="Search any company or ticker, like Nvidia" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => e.key === "Enter" && found.data?.[0] && open(found.data[0].ticker)} className="w-full rounded-md bg-white text-neutral-900 px-3 py-2 text-base" />
              {find && <div className="absolute inset-x-0 top-full z-40 max-h-[60vh] overflow-y-auto bg-white text-neutral-900 border rounded-md shadow-lg px-3">
                {found.data?.map((c) => <button key={c.ticker} onClick={() => open(c.ticker)} className={row + " w-full text-left"}><span><b>{c.ticker}</b> {c.name}</span><span className="text-neutral-600 whitespace-nowrap">{c.exchange}</span></button>)}
                {found.data?.length === 0 && <p className="py-2">No matches. Try the ticker.</p>}
                {found.error && <p className="py-2">{found.error}</p>}
              </div>}
            </div>
          </div>
          <div className="flex gap-1 overflow-x-auto pb-2">{watch.map((w) => <button key={w} onClick={() => open(w)} className={pill(w === tk)}>{w}</button>)}</div>
        </div>
      </header>

      {!tk ? <Home alerts={alerts} open={open} market={market.data} forecast={forecasts.market} onForecast={(r) => setForecasts((f) => ({ ...f, market: r }))} /> : <main className="flex-1 w-full max-w-7xl mx-auto p-4 grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem] content-start">
        <section className="min-w-0">
          <div className="flex justify-between gap-3">
            <div>
              <h1 className="font-serif text-2xl font-bold">{co.data?.name || tk}</h1>
              <p className="text-neutral-500 text-sm">{co.data ? `${co.data.exchange}, ${co.data.sector}` : "Loading company"}</p>
            </div>
            <button aria-label="Save to watchlist" aria-pressed={watch.includes(tk)} onClick={() => setWatch(watch.includes(tk) ? watch.filter((w) => w !== tk) : [...watch, tk])} className="size-11 grid place-items-center shrink-0"><Bookmark size={20} fill={watch.includes(tk) ? "currentColor" : "none"} /></button>
          </div>
          {price && <div className="flex flex-wrap items-baseline gap-x-3 mt-2">
            <span className="text-4xl font-bold">{fmt(price)}</span>
            {ref && <span style={tone(price - ref)}>{sign(price - ref)} ({((price / ref - 1) * 100).toFixed(2)}%) {tf}</span>}
            <span className="text-sm text-neutral-500">as of {day}</span>
          </div>}
          {price && <Alert key={tk} ticker={tk} price={price} alerts={alerts} setAlerts={setAlerts} />}
          {!import.meta.env.VITE_PREVIEW && <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={real} onChange={() => setReal(!real)} />Adjust chart for inflation</label>}

          {price && <Predictor key={tk} ticker={tk} price={stale && ai?.price > 0 ? +ai.price : price} vol={vol} drift={sig?.drift} source={stale && ai?.price > 0 ? "Latest price found by the AI" : `Close of ${day}`} />}

          <div className={full ? "fixed inset-0 z-50 bg-white p-4 flex flex-col" : "mt-3"}>
            {error ? <div className="h-56 grid place-content-center text-center gap-2"><p>Couldn’t load data: {error}</p><button onClick={() => { co.retry(); year.retry(); hist.retry(); }} className="border rounded-lg px-4 py-2">Try again</button></div>
              : pts ? <Chart key={tk + tf} pts={pts} mode={mode} c="$" full={full} /> : <div role="status" aria-label="Loading chart" className="h-56 sm:h-72 lg:h-96 rounded-lg bg-neutral-100 animate-pulse" />}
            <div className="flex items-center gap-1 overflow-x-auto mt-2">
              {(import.meta.env.VITE_PREVIEW ? ["1W", "1M", "1Y", "5Y", "ALL"] : Object.keys(H)).map((k) => <button key={k} onClick={() => setTf(k)} className={pill(tf === k)}>{k === "ALL" ? "All" : k}</button>)}
              <button aria-label="Switch chart style" onClick={() => setMode((mode + 1) % 3)} className="ml-auto size-10 grid place-items-center shrink-0"><CandlestickChart size={20} /></button>
              <button aria-label="Toggle fullscreen" onClick={() => setFull(!full)} className="size-10 grid place-items-center shrink-0">{full ? <Minimize2 size={20} /> : <Maximize2 size={20} />}</button>
            </div>
            <p className="text-xs text-neutral-500">Green: price. Red: one possible path ahead and its range, not each day’s move.{!import.meta.env.VITE_PREVIEW && " Blue: value from company filings."}</p>
          </div>

          <News ticker={tk} name={co.data?.name || tk} extra={ai?.news} />
          <Ad />
        </section>

        <section className="min-w-0">
          <nav className="flex gap-4 border-b mb-3 overflow-x-auto">{TABS.map((name) => <button key={name} onClick={() => setTab(name)} className="py-2 font-semibold border-b-2 whitespace-nowrap" style={tab === name ? { color: G, borderColor: G } : { borderColor: "transparent" }}>{name}</button>)}</nav>
          {!co.data ? <p className="text-neutral-500">{co.error || "Loading SEC filings"}</p> : <>
            {tab === "Overview" && <><Signals sig={sig} bars={five.data} price={price} /><AIForecast key={tk} name={`${co.data.name} (${tk})`} price={price} asOf={bars.at(-1)?.date} sig={sig} result={ai} onResult={(r) => setForecasts((f) => ({ ...f, [tk]: r }))} /><div className="mt-6"><Outlook co={co.data} bars={bars} price={price} vol={vol} /></div></>}
            {tab === "Overview" && (n < 1 ? null : <>
              {[["Fiscal year ended", years[n].end], ["Revenue", money(years[n].rev)], ["Operating cash flow", money(years[n].cfo)], ["Capital spending", money(years[n].capex)], ["DCF value per share", fair === null ? "Not modeled (no free cash flow)" : fmt(fair)]].map(([k, v]) => <div key={k} className={row}><span>{k}</span><b className="text-right">{v}</b></div>)}
              <p className="text-xs text-neutral-500 my-2">10-year cash-flow model, 10% discount rate, 2% terminal growth.</p>
              {fair !== null && price && vol && Object.entries(H).filter(([k]) => k !== "ALL").map(([k, T]) => <div key={k} className={row}><span>Forecast, {k}</span><span>{fmt(path(T))} ± {fmt(path(T) * Math.min(.9, vol * Math.sqrt(T)))}</span></div>)}
            </>)}

            {tab === "Hits and misses" && <Hits key={tk} name={`${co.data.name} (${tk})`} bars={five.data} price={price} sim={sim} onSim={(s) => { setHits((h) => ({ ...h, [tk]: s })); if (H[tf] < 1) setTf("1Y"); }} hit={shock} />}
            {tab === "Compare" && <Compare key={tk} ticker={tk} bars={bars} />}

            {tab === "Timeline" && <>
              <label htmlFor="scrub" className="font-semibold">Looking ahead {month} months, to {dateAt(month / 12)}</label>
              <input id="scrub" type="range" min="1" max="24" value={month} onChange={(e) => setMonth(+e.target.value)} className="w-full h-10" />
              {fair !== null && price && <p>Model path value: <b>{fmt(path(month / 12))}</b></p>}
              <p className="mb-4">{due.length ? `Results expected around ${due.map(dateAt).join(", ")} (estimated from last year’s filing dates).` : "No results release estimated in this window."}</p>
              <h2 className="font-semibold">Filings from the past year</h2>
              {events.map((e) => <a key={e.url} href={e.url} target="_blank" rel="noreferrer" className="block py-3 border-b hover:bg-neutral-50">
                <div className="flex justify-between text-sm"><span className="text-neutral-500">{e.date}</span>{e.pct !== null && <b style={tone(e.pct)}>{e.pct.toFixed(2)}% that day</b>}</div>
                <div className="underline">{e.title}</div>
              </a>)}
              <p className="text-xs text-neutral-500 mt-2">The price change is for the filing date and does not show the filing caused it.</p>
            </>}

            {tab === "Risk" && <>
              <p className="text-3xl font-bold">{score ?? "n/a"}<span className="text-base font-normal"> / 100 business pressure score</span></p>
              {parts.map(([k, v]) => <div key={k} className={row}><span>{k}</span><b>{Math.round(v)}</b></div>)}
              <p className="text-xs text-neutral-500 my-2">A rule-based screen of reported figures. It is not a probability of failure.</p>
              <h2 className="font-semibold mt-4">Test your own scenario</h2>
              {SHOCKS.map(([k, label], j) => {
                const without = n >= 1 ? valueAt(n, deltas.filter((_, x) => x !== j)) : null;
                return <div key={k} className="py-2">
                  <label className="flex justify-between gap-3"><span>{label}</span><b>{sc[k] || 0}%</b></label>
                  <input aria-label={label} type="range" min="0" max="100" value={sc[k] || 0} onChange={(e) => setScen({ ...scen, [tk]: { ...sc, [k]: +e.target.value } })} className="w-full h-8" />
                  {!!sc[k] && fair !== null && <p className="text-sm">Effect on DCF value: {sign(fair - without)} per share</p>}
                </div>;
              })}
              <button onClick={() => setScen({ ...scen, [tk]: {} })} className="border rounded-full px-4 py-2 text-sm">Reset</button>
            </>}

            {tab === "Ask" && <>
              {chat.filter((m) => m.tk === tk).map((m, i) => <div key={i} className="py-3 border-b"><b>{m.question}</b><p className="whitespace-pre-wrap">{m.answer}</p></div>)}
              <div className="flex gap-2 mt-3"><input aria-label="Your question" value={ask} onChange={(e) => setAsk(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder={`Ask about ${tk}`} className="flex-1 min-w-0 border rounded-lg px-3 py-2 text-base" /><button onClick={send} disabled={busy} className="rounded-lg px-4 text-white font-semibold disabled:opacity-50" style={{ background: G }}>{busy ? "Sending" : "Ask"}</button></div>
              <p className="text-xs text-neutral-500 mt-2">Answers are generated by Claude from the data on this page and can be wrong.</p>
            </>}
          </>}
          <Ad box />
          <p className="text-xs text-neutral-500 mt-6">Predictions are estimates, not financial advice. {import.meta.env.VITE_PREVIEW ? "Prices for 19 large companies run to 24 December 2026, others to 15 December." : "Sources: Twelve Data, SEC EDGAR, FRED, GDELT."}</p>
        </section>
      </main>}

      <div className="w-full max-w-4xl mx-auto px-4">
        <Ad />
        {!import.meta.env.VITE_PREVIEW && <nav className="flex flex-wrap justify-center gap-6 text-sm text-neutral-500 underline pb-6">
          <a href="/about.html">How it works</a><a href="/privacy.html">Privacy, terms and contact</a>
        </nav>}
      </div>

          </div>
  );
}
