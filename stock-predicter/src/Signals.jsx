import { fmt, tone, G, R } from "./lib.js";

export const callColor = (call) => (call === "Up" ? G : call === "Down" ? R : "#525252");

export default function Signals({ sig, bars, price }) {
  const past = [1, 3, 5].map((y) => {
    const start = Date.now() - y * 31557600000, b = bars?.find((x) => Date.parse(x.date) >= start);
    return price && b && Date.parse(bars[0].date) <= start + 60 * 864e5 && [y, (1000 * price) / b.c];
  }).filter(Boolean);
  return (
    <>
      {sig && <section>
        <div className="flex items-baseline justify-between border-b-2 border-neutral-900 pb-1"><h2 className="font-serif text-xl font-bold">Pattern prediction</h2><b className="text-3xl" style={{ color: callColor(sig.call) }}>{sig.call}</b></div>
        {sig.rows.map(([k, v]) => <div key={k} className="flex justify-between py-1 border-b"><span>{k}</span><span style={{ color: v > 0 ? G : v < 0 ? R : undefined }}>{v > 0 ? "Bullish" : v < 0 ? "Bearish" : "Neutral"}</span></div>)}
        {sig.n < 20 ? <p className="text-sm mt-2">Only {sig.n} past weeks had this reading, too few to judge how reliable it is on this stock.</p> : <p className="text-sm mt-2">Track record on this stock: after {sig.n} earlier weeks with the same reading, the price was {sig.call === "Down" ? "lower" : "higher"} 13 weeks later {Math.round(sig.hit * 100)}% of the time. For any week it was {Math.round(sig.base * 100)}%.</p>}
      </section>}
      {past.length > 0 && <section className="mt-6">
        <h2 className="font-serif text-xl font-bold">If you had put in $1,000</h2>
        {past.map(([y, v]) => <div key={y} className="flex justify-between py-1 border-b"><span>{y} year{y > 1 ? "s" : ""} ago</span><b style={tone(v - 1000)}>{fmt(v)} at the last close</b></div>)}
      </section>}
    </>
  );
}
