import { useState } from "react";
import { G, R, V, fmt, dateAt } from "./lib.js";

export default function Chart({ pts, mode, c, full }) {
  const [hi, setHi] = useState(null);
  const vals = pts.flatMap((p) => [p.price, p.iv, p.fc, mode && p.fc !== null ? p.fc + p.band : null, mode && p.fc !== null ? p.fc - p.band : null, mode === 2 ? p.h : null, mode === 2 ? p.l : null]).filter((v) => v != null);
  const lo = Math.min(...vals), span = Math.max(...vals) - lo || 1;
  const x = (i) => (i / 72) * 600, y = (v) => 210 - ((v - lo) / span) * 200;
  const line = (k) => pts.map((p, i) => (p[k] === null ? "" : `${x(i)},${y(p[k])}`)).join(" ");
  const cone = pts.slice(48).map((p, i) => `${x(i + 48)},${y(p.fc + p.band)}`).concat(pts.slice(48).map((p, i) => `${x(i + 48)},${y(p.fc - p.band)}`).reverse()).join(" ");
  const move = (e) => { const b = e.currentTarget.getBoundingClientRect(); setHi(Math.max(0, Math.min(72, Math.round(((e.clientX - b.left) / b.width) * 72)))); };
  const h = hi === null ? null : pts[hi];
  const stroke = (color, dash) => ({ fill: "none", stroke: color, strokeWidth: 2, strokeDasharray: dash, vectorEffect: "non-scaling-stroke" });
  return (
    <div className={"relative " + (full ? "flex-1" : "h-56 sm:h-72 lg:h-96")}>
      <svg viewBox="0 0 600 220" preserveAspectRatio="none" className="w-full h-full touch-pan-y select-none" role="img" aria-label="Price, intrinsic value and forecast chart" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHi(null)}>
        <line x1="0" x2="600" y1={y(pts[0].price)} y2={y(pts[0].price)} {...stroke("#CBD5E1", "2 5")} />
        <line x1={x(48)} x2={x(48)} y1="0" y2="220" {...stroke("#E2E8F0")} />
        {mode > 0 && <polygon points={cone} fill={R} opacity="0.1" />}
        {mode < 2 ? <polyline points={line("price")} {...stroke(G)} /> : pts.slice(0, 49).map((p, i) => {
          const color = p.c >= p.o ? G : R;
          return <g key={i}><line x1={x(i)} x2={x(i)} y1={y(p.h)} y2={y(p.l)} stroke={color} /><rect x={x(i) - 3} width="6" y={y(Math.max(p.o, p.c))} height={Math.max(1, Math.abs(y(p.o) - y(p.c)))} fill={color} /></g>;
        })}
        <polyline points={line("iv")} {...stroke(V, "6 4")} />
        <polyline points={line("fc")} {...stroke(R, "3 3")} />
        {h && <line x1={x(hi)} x2={x(hi)} y1="0" y2="220" {...stroke("#64748B")} />}
      </svg>
      {h && (
        <div className="absolute top-0 left-0 bg-white border rounded-lg p-2 text-xs tabular-nums pointer-events-none">
          <div className="text-slate-500">{dateAt(h.t)}</div>
          {h.price !== null && <div style={{ color: G }}>Market {fmt(h.price, c)}</div>}
          {h.iv !== null && <div style={{ color: V }}>DCF value {fmt(h.iv, c)}</div>}
          {h.fc !== null && <div style={{ color: R }}>Possible path {fmt(h.fc, c)}</div>}
        </div>
      )}
      <div className="absolute right-0 top-0 text-xs text-slate-400 tabular-nums pointer-events-none">{fmt(lo + span, c)}</div>
      <div className="absolute right-0 bottom-0 text-xs text-slate-400 tabular-nums pointer-events-none">{fmt(lo, c)}</div>
    </div>
  );
}

