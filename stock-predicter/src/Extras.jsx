import { useState } from "react";
import { fmt, tone } from "./lib.js";
import { callColor } from "./Signals.jsx";

export const reached = (a, price) => (price - a.target) * (a.from - a.target) <= 0;

export function Alert({ ticker, price, alerts, setAlerts }) {
  const [v, setV] = useState("");
  const a = alerts[ticker];
  return (
    <div className="flex flex-wrap items-center gap-2 mt-2 text-sm">
      {a ? <>Alert at {fmt(a.target)}: <b>{reached(a, price) ? "reached" : "waiting"}</b><button className="underline" onClick={() => { const { [ticker]: _, ...rest } = alerts; setAlerts(rest); }}>Remove</button></>
        : <>Alert me at<input type="number" value={v} onChange={(e) => setV(e.target.value)} aria-label="Alert price" className="w-28 border rounded-md px-2 py-1" /><button className="underline" onClick={() => +v > 0 && setAlerts({ ...alerts, [ticker]: { target: +v, from: price } })}>Set alert</button></>}
    </div>
  );
}

export function MarketStatus() {
  const ny = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const mins = ny.getHours() * 60 + ny.getMinutes(), day = `${ny.getFullYear()}-${ny.getMonth() + 1}-${ny.getDate()}`;
  const open = ny.getDay() % 6 !== 0 && mins >= 570 && mins < 960 && !["2026-12-25", "2027-1-1"].includes(day);
  return <p className="text-sm font-semibold">US market {open ? "open" : "closed"}. It is {ny.toLocaleString("en-GB", { weekday: "long", hour: "2-digit", minute: "2-digit" })} in New York.</p>;
}

export function Tape({ rows, open }) {
  return (
    <div className="overflow-hidden whitespace-nowrap border-y py-2 mt-4">
      <div className="inline-block animate-[tape_60s_linear_infinite] hover:[animation-play-state:paused]">
        {[...rows, ...rows].map((r, i) => <button key={i} onClick={() => open(r.ticker)} className="mr-7 text-sm"><b>{r.ticker}</b> {fmt(r.price)} <span style={tone(r.change)}>{r.change.toFixed(2)}%</span></button>)}
      </div>
    </div>
  );
}

export function Heatmap({ rows, open }) {
  if (!rows.length) return null;
  return (
    <section className="mt-8">
      <h2 className="font-serif text-xl font-bold mb-2">Heat map of the largest companies</h2>
      <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-0.5">
        {rows.map((r) => {
          const a = Math.min(1, .15 + Math.abs(r.change) / 4);
          return <button key={r.ticker} onClick={() => open(r.ticker)} className="py-3 text-center" style={{ background: r.change >= 0 ? `rgba(0,128,88,${a})` : `rgba(200,55,20,${a})`, color: a > .5 ? "#fff" : "#171717" }}><b className="block">{r.ticker}</b><span className="text-xs">{r.change.toFixed(2)}%</span></button>;
        })}
      </div>
    </section>
  );
}

export function Mood({ rows }) {
  if (!rows.length) return null;
  const share = (c) => Math.round((rows.filter((r) => r.call === c).length / rows.length) * 100);
  return (
    <section className="mb-6">
      <h2 className="font-serif text-xl font-bold mb-2">Market mood</h2>
      <div className="flex h-3">{["Up", "Unclear", "Down"].map((c) => <span key={c} style={{ width: `${share(c)}%`, background: callColor(c) }} />)}</div>
      <p className="text-sm mt-1">Of {rows.length} large companies, {share("Up")}% point up, {share("Unclear")}% are unclear and {share("Down")}% point down.</p>
    </section>
  );
}
