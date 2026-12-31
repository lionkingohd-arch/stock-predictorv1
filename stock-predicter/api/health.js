// Open /api/health on your site to see which service is failing and why.
const key = (name) => { if (!process.env[name]) throw new Error(`${name} is not set in Vercel`); return process.env[name]; };
const check = async (name, run) => { try { await run(); return [name, "ok"]; } catch (e) { return [name, e.message]; } };
export default async function handler(req, res) {
  res.status(200).json(Object.fromEntries(await Promise.all([
    check("prices", async () => { const d = await (await fetch(`https://api.twelvedata.com/api_usage?apikey=${key("TWELVEDATA_API_KEY")}`)).json(); if (d.status === "error") throw new Error(d.message); }),
    check("filings", async () => { const r = await fetch("https://data.sec.gov/submissions/CIK0000320193.json", { headers: { "User-Agent": key("SEC_USER_AGENT") } }); if (!r.ok) throw new Error(`SEC returned ${r.status}. SEC_USER_AGENT needs your name and email.`); }),
    check("ai", async () => { const r = await fetch("https://api.anthropic.com/v1/models", { headers: { "x-api-key": key("ANTHROPIC_API_KEY"), "anthropic-version": "2023-06-01" } }); if (!r.ok) throw new Error(`Anthropic returned ${r.status}`); }),
  ])));
}
