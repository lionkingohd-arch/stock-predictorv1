import { useState } from "react";
import { fmt, tone, R } from "./lib.js";
import { weekly } from "./signals.js";
import { askText } from "./ai.js";

// [key, label, assumed price hit in % at full strength]
export const SCENARIOS = [["line", "Miss in the production line", 12], ["trade", "Lost trade deal or new tariff", 10], ["tech", "A rival technology takes over", 25], ["rates", "Interest rate spike", 8]];

function Ask({ label, prompt }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async () => { setBusy(true); try { setText(await askText(prompt)); } catch (e) { setText(e.message || "Unavailable right now."); } setBusy(false); };
  return (
    <div>
      <button onClick={run} disabled={busy} className="text-sm underline disabled:opacity-60">{busy ? "Searching the news" : label}</button>
      {text && <p className="text-sm whitespace-pre-wrap break-words py-1">{text}</p>}
    </div>
  );
}

export default function Hits({ name, bars, price, sim, onSim, hit }) {
  const end = bars?.length ? Date.parse(bars.at(-1).date) : 0;
  const w = bars ? weekly(bars.filter((b) => end - Date.parse(b.date) < 900 * 864e5)) : [];
  const moves = w.slice(1).map((b, i) => ({ date: b.date.slice(0, 10), pct: (b.c / w[i].c - 1) * 100 })).sort((a, b) => a.pct - b.pct);
  return (
    <>
      <h2 className="font-serif text-xl font-bold">Production line watch</h2>
      <Ask label="Check for factory, supply or delivery problems" prompt={`Search the web for recent production line problems, factory halts, recalls or delivery misses at ${name}. Answer in under 90 words of plain text, with dates and one source link. Say so if you find none.`} />
      <h2 className="font-serif text-xl font-bold mt-5">What if something goes wrong?</h2>
      {SCENARIOS.map(([k, label]) => (
        <label key={k} className="block py-1">
          <span className="flex justify-between"><span>{label}</span><b>{sim[k] || 0}%</b></span>
          <input type="range" min="0" max="100" value={sim[k] || 0} onChange={(e) => onSim({ ...sim, [k]: +e.target.value })} aria-label={label} className="w-full" />
        </label>
      ))}
      <p className="py-2 border-b">{hit > 0 ? <>Estimated hit: <b style={{ color: R }}>−{(hit * 100).toFixed(1)}%</b>, about {fmt(price * hit)} a share. The red line on the chart shows it.</> : "Move a slider to see the hit on the forecast line."}</p>
      <p className="text-xs text-neutral-600 mt-1">These are assumptions: 12% for a production miss, 10% trade, 25% technology and 8% rates at full strength, scaled by how much this stock swings. Half of the drop is assumed to recover within a year.</p>
      {[["Biggest misses", moves.slice(0, 4)], ["Biggest hits", moves.slice(-4).reverse()]].map(([title, list]) => (
        <div key={title}>
          <h2 className="font-serif text-xl font-bold mt-5">{title}</h2>
          {list.map((m) => (
            <div key={m.date} className="py-2 border-b">
              <div className="flex justify-between"><span>Week to {m.date}</span><b style={tone(m.pct)}>{m.pct.toFixed(1)}%</b></div>
              <Ask label="Why did it move?" prompt={`Search the web: why did ${name} stock move ${m.pct.toFixed(1)}% in the week ending ${m.date}? Answer in under 60 words of plain text with one source link. Mention production problems if they played a part. Say if you cannot tell.`} />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}
