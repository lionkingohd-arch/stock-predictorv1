import { fmt, cdf } from "./lib.js";

export default function Outlook({ co, bars, price, vol }) {
  if (!price) return null;
  const year = bars.filter((b) => Date.parse(bars.at(-1).date) - Date.parse(b.date) <= 31557600000).map((b) => b.c);
  const cap = co.marketCap || (co.years?.at(-1)?.shares || 0) * price;
  const stats = [["Market value", !cap ? "n/a" : cap >= 1e12 ? `$${(cap / 1e12).toFixed(2)}T` : `$${(cap / 1e9).toFixed(2)}B`], ["Yearly volatility", vol ? `${(vol * 100).toFixed(0)}%` : "n/a"], ["52-week high", fmt(Math.max(...year))], ["52-week low", fmt(Math.min(...year))]];
  return (
    <>
      <div className="grid grid-cols-2 gap-x-4">{stats.map(([k, v]) => <div key={k} className="py-2 border-b"><div className="text-sm text-neutral-600">{k}</div><div className="text-xl font-semibold">{v}</div></div>)}</div>
      {vol && <>
        <h2 className="font-serif text-xl font-bold mt-6">Likely ranges</h2>
        <table className="w-full text-sm">
          <thead><tr className="text-left text-neutral-600 border-b"><th className="py-1 font-normal">In</th><th className="font-normal">Likely range</th><th className="font-normal text-right">Up 10% or more</th></tr></thead>
          <tbody>{[["1 week", 1 / 52], ["1 month", 1 / 12], ["6 months", .5], ["1 year", 1]].map(([k, T]) => {
            const s = vol * Math.sqrt(T);
            return <tr key={k} className="border-b"><td className="py-2">{k}</td><td>{fmt(price * Math.exp(-s))} to {fmt(price * Math.exp(s))}</td><td className="text-right">{Math.round(cdf((-Math.log(1.1) - (s * s) / 2) / s) * 100)}%</td></tr>;
          })}</tbody>
        </table>
        <p className="text-xs text-neutral-600 mt-1">The range covers about 2 in 3 outcomes. Estimated from past price swings, not advice.</p>
      </>}
    </>
  );
}
