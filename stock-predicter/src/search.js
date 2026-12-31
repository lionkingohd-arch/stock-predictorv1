// The company list ships with the site, so search works even when a data service is down.
import { rank } from "./match.js";
let cached;
const load = () => (cached ||= import("./tickers.json").then((m) => m.default));
export const searchCompanies = async (q) => rank(await load(), q, (r) => r[0], (r) => r[1]).map(([ticker, name, exchange]) => ({ ticker, name, exchange }));
export async function companyInfo(t) {
  const r = (await load()).find((x) => x[0] === t);
  return { ticker: t, name: r?.[1] || t, exchange: r?.[2] || "US", sector: r?.[3] || "", years: [], filings: [] };
}
