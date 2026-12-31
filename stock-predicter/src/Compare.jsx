import { useState } from "react";
import { tone, G, V } from "./lib.js";

export default function Compare({ ticker, bars }) {
  const [q, setQ] = useState("");
  const [other, setOther] = useState(null);
  const [note, setNote] = useState("");
  const get = (u) => fetch(u).then((r) => r.json());
  const run = async () => {
    try {
      const [m] = await get(`/api/data?type=search&q=${encodeURIComponent(q)}`);
      if (!m) return setNote("No company found.");
      setOther({ ticker: m.ticker, bars: await get(`/api/data?type=prices&ticker=${m.ticker}&range=1Y`) });
      setNote("");
    } catch { setNote("Couldn’t load that company."); }
  };
  const lines = [[ticker, bars, G], other && [other.ticker, other.bars, V]].filter((l) => l && l[1].length > 1).map(([t, b, color]) => {
    const start = Date.parse(b[0].date), span = Date.parse(b.at(-1).date) - start;
    return { t, color, p: b.map((x) => [(Date.parse(x.date) - start) / span, (x.c / b[0].c - 1) * 100]) };
  });
  const all = lines.flatMap((l) => l.p.map((p) => p[1])), lo = Math.min(0, ...all), height = Math.max(0, ...all) - lo || 1;
  const y = (v) => 155 - ((v - lo) / height) * 150;
  return (
    <>
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && run()} placeholder="Compare with, like AMD" aria-label="Compare with" className="flex-1 min-w-0 border rounded-md px-3 py-2" />
        <button onClick={run} className="rounded-md bg-neutral-900 text-white font-semibold px-4">Compare</button>
      </div>
      {note && <p className="text-sm mt-2">{note}</p>}
      <svg viewBox="0 0 300 160" preserveAspectRatio="none" className="w-full h-48 mt-3" role="img" aria-label="Price change over one year">
        <line x1="0" x2="300" y1={y(0)} y2={y(0)} stroke="#d4d4d4" />
        {lines.map((l) => <polyline key={l.t} fill="none" stroke={l.color} strokeWidth="2" vectorEffect="non-scaling-stroke" points={l.p.map(([x, v]) => `${x * 300},${y(v)}`).join(" ")} />)}
      </svg>
      {lines.map((l) => <div key={l.t} className="flex justify-between py-1 border-b"><span style={{ color: l.color }}><b>{l.t}</b> over one year</span><b style={tone(l.p.at(-1)[1])}>{l.p.at(-1)[1].toFixed(1)}%</b></div>)}
    </>
  );
}
