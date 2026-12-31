import { useEffect, useState } from "react";

export default function News({ ticker, name, extra }) {
  const [items, setItems] = useState([]);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    let live = true;
    const q = name.replace(/\b(inc|incorporated|corp|corporation|company|co|ltd|limited|plc|holdings?|group|class [a-c])\b|[,.]/gi, " ").replace(/\s+/g, " ").trim();
    const load = () => fetch(`/api/data?type=news&ticker=${ticker}&q=${encodeURIComponent(q)}`).then((r) => r.json()).then((d) => live && Array.isArray(d) && setItems(d)).catch(() => {});
    setItems([]);
    load();
    const poll = setInterval(load, 30000);
    return () => { live = false; clearInterval(poll); };
  }, [ticker, name]);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, [paused]);
  useEffect(() => { if (extra?.length) setTick(extra.length - 1); }, [extra]);
  const all = [...(extra || []).filter((a) => String(a.url).startsWith("https://")), ...items];
  const n = all.length;
  const shown = Array.from({ length: Math.min(n, 6) }, (_, i) => all[(((tick - i) % n) + n) % n]);
  return (
    <section className="mt-8" aria-label="News">
      <div className="flex justify-between items-baseline border-b-2 border-neutral-900 pb-1">
        <h2 className="font-serif text-xl font-bold">News wire</h2>
        <button onClick={() => setPaused(!paused)} className="text-sm underline">{paused ? "Resume" : "Pause"}</button>
      </div>
      <p className="text-xs text-neutral-600 py-1">{import.meta.env.VITE_PREVIEW ? "Cycling through real headlines and market moves from 15 to 24 December." : "Cycling through recent stories. New ones are checked every 30 seconds."}</p>
      {shown.map((a, i) => (
        <a key={`${a.title}-${i}`} href={a.url} target={a.url.startsWith("#") ? "_self" : "_blank"} rel="noreferrer" className={"block py-2 px-1 border-b " + (i === 0 ? "bg-amber-50" : "hover:bg-neutral-50")}>
          <div className="font-semibold truncate">{a.title}</div>
          <div className="text-xs text-neutral-600">{a.source}, {a.date}</div>
        </a>
      ))}
      {!n && <p className="py-2 text-neutral-600">No stories yet.</p>}
    </section>
  );
}
