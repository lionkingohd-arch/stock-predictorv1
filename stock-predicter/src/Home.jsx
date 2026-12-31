import { useEffect, useState } from "react";
import { fmt, tone } from "./lib.js";
import News from "./News.jsx";
import AIForecast from "./AIForecast.jsx";
import { callColor } from "./Signals.jsx";
import Ad from "./Ad.jsx";
import { PredictorPicker } from "./Predictor.jsx";
import { MarketStatus, Tape, Heatmap, Mood, reached } from "./Extras.jsx";

const VIEWS = {
  "Likely up": (a) => a.filter((r) => r.call === "Up").sort((x, y) => y.score - x.score || y.cap - x.cap),
  "Likely down": (a) => a.filter((r) => r.call === "Down").sort((x, y) => x.score - y.score || y.cap - x.cap),
  Gainers: (a) => [...a].sort((x, y) => y.change - x.change),
  Losers: (a) => [...a].sort((x, y) => x.change - y.change),
  Largest: (a) => [...a].sort((x, y) => y.cap - x.cap),
};

export default function Home({ open, market, forecast, onForecast, alerts }) {
  const [screen, setScreen] = useState(null);
  const [view, setView] = useState("Likely up");
  const [sector, setSector] = useState("");
  useEffect(() => {
    const load = () => fetch("/api/data?type=screen").then((r) => r.json()).then(setScreen).catch(() => setScreen((old) => old || { rows: [] }));
    load();
    if (import.meta.env.VITE_PREVIEW) return;
    const id = setInterval(load, 600000);
    return () => clearInterval(id);
  }, []);
  const rows = screen?.rows || [];
  const big = [...rows].sort((a, b) => b.cap - a.cap).slice(0, 32);
  const sectors = [...new Set(rows.map((r) => r.sector).filter(Boolean))].sort();
  const moves = sectors.map((s) => { const a = rows.filter((r) => r.sector === s); return [s, a.reduce((t, r) => t + r.change, 0) / a.length]; }).sort((a, b) => b[1] - a[1]);
  const shown = VIEWS[view](rows.filter((r) => !sector || r.sector === sector)).slice(0, 15);
  const max = Math.max(...moves.map((m) => Math.abs(m[1])), 1);
  return (
    <main className="flex-1 w-full max-w-7xl mx-auto p-4">
      <h1 className="font-serif text-3xl sm:text-4xl font-bold">Markets at the last close</h1>
      <MarketStatus />
      {Object.entries(alerts).map(([t, a]) => { const r = rows.find((x) => x.ticker === t); return <button key={t} onClick={() => open(t)} className="block text-sm underline">{t} alert at {fmt(a.target)}{r && reached(a, r.price) ? " has been reached" : ""}</button>; })}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
        {market?.map((m) => <div key={m.s} className="border-t-2 border-neutral-900 pt-2"><div className="text-sm text-neutral-600">{m.s}</div><div className="text-2xl font-bold">{m.price.toLocaleString("en-US")}</div><div style={tone(m.change)}>{m.change >= 0 ? "+" : ""}{m.change.toFixed(2)}%</div></div>)}
      </div>
      <PredictorPicker />
      <Tape rows={big} open={open} />
      <Heatmap rows={big} open={open} />
      <Ad />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_24rem] gap-8 mt-8">
        <section className="min-w-0">
          <div className="flex gap-4 overflow-x-auto border-b">{Object.keys(VIEWS).map((v) => <button key={v} onClick={() => setView(v)} className={"py-2 whitespace-nowrap font-semibold border-b-2 " + (v === view ? "border-neutral-900" : "border-transparent text-neutral-600")}>{v}</button>)}</div>
          {sectors.length > 0 && <select aria-label="Sector" value={sector} onChange={(e) => setSector(e.target.value)} className="mt-2 border rounded-md px-2 py-1 bg-white"><option value="">All sectors</option>{sectors.map((s) => <option key={s}>{s}</option>)}</select>}
          {!screen && <p className="py-4">Scanning large companies</p>}
          {shown.map((r) => (
            <button key={r.ticker} onClick={() => open(r.ticker)} className="w-full grid grid-cols-[minmax(0,1fr)_auto_auto] gap-4 items-center py-2 border-b text-left hover:bg-neutral-50">
              <span className="truncate"><b>{r.ticker}</b> <span className="text-neutral-600">{r.name}</span></span>
              <span className="text-right">{fmt(r.price)}<span className="block text-sm" style={tone(r.change)}>{r.change.toFixed(2)}%</span></span>
              <span className="w-20 text-right"><b style={{ color: callColor(r.call) }}>{r.call}</b><span className="block text-xs text-neutral-600">{r.n >= 20 ? `${Math.round(r.hit * 100)}% of ${r.n}` : "few cases"}</span></span>
            </button>
          ))}
          <p className="text-xs text-neutral-600 mt-2">Predictions come from price patterns. The small figure is how often that reading matched the next 13 weeks on the same stock, and over how many weeks. It is history, not a promise.</p>
          <News ticker="" name="stock market" extra={forecast?.news} />
        </section>
        <aside>
          <Mood rows={rows} />
          <AIForecast name="the S&P 500 index" price={market?.[0]?.price} asOf={screen?.asOf || "the last close"} result={forecast} onResult={onForecast} />
          <Ad box />
          {moves.length > 0 && <section className="mt-8">
            <h2 className="font-serif text-xl font-bold">Sectors</h2>
            {moves.map(([s, m]) => <button key={s} onClick={() => setSector(s)} className="w-full text-left py-1">
              <span className="flex justify-between text-sm"><span>{s}</span><span style={tone(m)}>{m.toFixed(2)}%</span></span>
              <span className="block h-1.5" style={{ width: `${(Math.abs(m) / max) * 100}%`, background: tone(m).color }} />
            </button>)}
          </section>}
        </aside>
      </div>
      <p className="text-xs text-neutral-600 mt-6">Predictions are estimates, not financial advice.{import.meta.env.VITE_PREVIEW && " The company lists use the 15 December close, the latest day available for all of them. Stock pages show the newest price."}</p>
    </main>
  );
}
