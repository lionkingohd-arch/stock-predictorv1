import { useEffect, useState } from "react";
import { fmt, cdf, G, R } from "./lib.js";
import { startFeed } from "./live.js";
import { analyse } from "./signals.js";

const HORIZONS = [["Next day", 1], ["Next week", 5], ["Next month", 21]];
const dayName = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

export default function Predictor({ ticker, price, vol, drift = 0, source }) {
  const [tick, setTick] = useState(null);
  const [status, setStatus] = useState("");
  useEffect(() => {
    if (import.meta.env.VITE_PREVIEW) return;
    let frame = 0, last;
    const stop = startFeed(ticker, (p, at) => { last = { price: p, at }; frame ||= requestAnimationFrame(() => { frame = 0; setTick(last); }); }, setStatus);
    return () => { stop(); cancelAnimationFrame(frame); };
  }, [ticker]);
  const now = tick?.price ?? price, v = vol || .3;
  return (
    <section className="border-2 border-neutral-900 rounded-md p-3 my-3" aria-label="Predictor">
      <div className="flex justify-between gap-2 text-lg"><h2 className="font-bold">Predictor, {ticker}</h2><b>{fmt(now)}</b></div>
      <p className="text-xs text-neutral-600">{tick ? `Live price at ${new Date(tick.at).toLocaleTimeString("en-GB")}.${String(tick.at % 1000).padStart(3, "0")}` : status ? `${status}. ${source}` : source}</p>
      <table className="w-full text-sm mt-2">
        <thead><tr className="text-left text-neutral-600 border-b"><th className="font-normal py-1">When</th><th className="font-normal">Predicted</th><th className="font-normal">Likely range</th><th className="font-normal text-right">Higher</th></tr></thead>
        <tbody>{HORIZONS.map(([label, days]) => {
          const s = v * Math.sqrt(days / 252), mu = (drift * days) / 65, up = cdf((mu - (s * s) / 2) / s);
          return <tr key={label} className="border-b"><td className="py-1.5">{label}</td><td><b>{fmt(now * (1 + mu))}</b></td><td className="text-xs">{fmt(now * (1 + mu - s))} to {fmt(now * (1 + mu + s))}</td><td className="text-right font-bold" style={{ color: up >= .5 ? G : R }}>{Math.round(up * 100)}%</td></tr>;
        })}</tbody>
      </table>
      <p className="text-xs text-neutral-600 mt-1">Estimated from this stock’s price patterns and swings. A figure near 50% means it could go either way.</p>
    </section>
  );
}

export function PredictorPicker() {
  const [ticker, setTicker] = useState("NVDA");
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/data?type=prices&ticker=${ticker}&range=5Y`).then((r) => r.json()).then((bars) => {
      if (!live || !Array.isArray(bars)) return;
      const end = Date.parse(bars.at(-1).date), year = bars.filter((b) => end - Date.parse(b.date) <= 31557600000);
      const sum = year.slice(1).reduce((s, b, i) => s + Math.log(b.c / year[i].c) ** 2, 0);
      setData({ ticker, price: bars.at(-1).c, vol: Math.sqrt(sum / ((end - Date.parse(year[0].date)) / 31557600000)), drift: analyse(bars)?.drift, source: `Close of ${dayName(end)}` });
    }).catch(() => {});
    return () => { live = false; };
  }, [ticker]);
  return (
    <div className="mt-4">
      <div className="flex gap-4 text-sm">{["NVDA", "AAPL", "MSFT", "TSLA", "META", "GOOG"].map((t) => <button key={t} onClick={() => setTicker(t)} className={"font-semibold border-b-2 " + (t === ticker ? "border-neutral-900" : "border-transparent text-neutral-600")}>{t}</button>)}</div>
      {data && <Predictor key={data.ticker} {...data} />}
    </div>
  );
}
