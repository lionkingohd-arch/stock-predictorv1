// Typo-tolerant company search, shared by the server and the preview.
const distance = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] !== b[j - 1]));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
  }
  return d[a.length][b.length];
};
export function rank(list, query, tickerOf, nameOf, sizeOf = () => 0) {
  const q = String(query).trim().toLowerCase();
  if (!q) return [];
  const score = (x) => {
    const t = tickerOf(x).toLowerCase(), n = nameOf(x).toLowerCase();
    if (t === q) return 0;
    if (n.startsWith(q)) return 1;
    if (t.startsWith(q)) return 2;
    if (n.includes(q)) return 3;
    return q.length > 3 && distance(q, n.split(/[\s.,]+/)[0]) <= (q.length > 6 ? 2 : 1) ? 4 : 9;
  };
  return list.map((x, i) => ({ x, i, s: score(x) })).filter((r) => r.s < 9).sort((a, b) => a.s - b.s || sizeOf(b.x) - sizeOf(a.x) || a.i - b.i).slice(0, 12).map((r) => r.x);
}
