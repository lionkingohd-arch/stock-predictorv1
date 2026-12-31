export const G = "#00A873", R = "#E8481F", V = "#2563EB";
export const fmt = (n, c = "$") => (n < 0 ? "−" : "") + c + Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const sign = (n, c) => (n >= 0 ? "+" : "") + fmt(n, c);
export const tone = (n) => ({ color: n >= 0 ? G : R });
export const dateAt = (years) => new Date(Date.now() + years * 31557600000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
// 10-year free-cash-flow-to-equity DCF per share, 2% terminal growth.
export function dcf(revenuePerShare, [g, m, capex, rate]) {
  let v = 0, rev = revenuePerShare, fcf = 0;
  for (let y = 1; y <= 10; y++) { rev *= 1 + g; fcf = rev * (m - capex); v += fcf / (1 + rate) ** y; }
  return Math.max(0, v + (Math.max(fcf, 0) * 1.02) / (rate - .02) / (1 + rate) ** 10);
}
export function cdf(z) {
  const t = 1 / (1 + .2316419 * Math.abs(z)), p = .3989423 * Math.exp((-z * z) / 2) * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
