// Rule-based price patterns, each checked against the same stock's own past.
const DAY = 864e5;
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export const weekly = (bars) => {
  const out = [];
  let next = Infinity;
  for (let i = bars.length - 1; i >= 0; i--) {
    const t = Date.parse(bars[i].date);
    if (t <= next) { out.push(bars[i]); next = t - 6 * DAY; }
  }
  return out.reverse();
};
function patterns(c, i) {
  const avg = (n) => mean(c.slice(i - n + 1, i + 1));
  let up = 0, down = 0;
  for (let k = i - 13; k <= i; k++) { const d = c[k] - c[k - 1]; if (d > 0) up += d; else down -= d; }
  const rsi = 100 - 100 / (1 + up / (down || 1e-9));
  return [["Price vs 30-week average", c[i] > avg(30) ? 1 : -1], ["13-week momentum", c[i] > c[i - 13] ? 1 : -1], ["10-week vs 30-week trend", avg(10) > avg(30) ? 1 : -1], [`Strength index (RSI ${Math.round(rsi)})`, rsi < 35 ? 1 : rsi > 70 ? -1 : 0]];
}
const total = (rows) => rows.reduce((s, r) => s + r[1], 0);
const callOf = (score) => (score >= 2 ? "Up" : score <= -2 ? "Down" : "Unclear");
export function analyse(bars) {
  if (!bars?.length) return null;
  const end = Date.parse(bars.at(-1).date);
  const c = weekly(bars.filter((b) => end - Date.parse(b.date) < 1000 * DAY)).map((b) => b.c), n = c.length;
  if (n < 45) return null;
  const rows = patterns(c, n - 1), score = total(rows), call = callOf(score), same = [], all = [];
  for (let i = 30; i + 13 < n; i++) {
    const r = c[i + 13] / c[i] - 1;
    all.push(r);
    if (callOf(total(patterns(c, i))) === call) same.push(r);
  }
  const hit = (a) => mean(a.map((r) => ((call === "Down" ? r < 0 : r > 0) ? 1 : 0)));
  return { rows, score, call, hit: hit(same), base: hit(all), n: same.length, drift: (mean(same) * same.length) / (same.length + 20) };
}
