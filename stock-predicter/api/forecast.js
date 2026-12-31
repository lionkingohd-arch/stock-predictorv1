// The CDN keeps each company's answer for 10 minutes, so visitors share one AI call.
import { forecastPrompt } from "../src/prompt.js";
const hits = new Map();
export default async function handler(req, res) {
  const name = String(req.query.name || "").replace(/[^\w\s().,&'-]/g, "").slice(0, 80);
  if (!name) return res.status(400).json({ error: "Missing company" });
  const ip = req.headers["x-forwarded-for"] || "?", recent = (hits.get(ip) || []).filter((t) => Date.now() - t < 60000);
  if (recent.length >= 5) return res.status(429).json({ error: "Too many requests. Wait a minute." });
  hits.set(ip, [...recent, Date.now()]);
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6", max_tokens: 3000, tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 4 }], messages: [{ role: "user", content: forecastPrompt(name) }] }),
  });
  if (!r.ok) return res.status(502).json({ error: "The forecast service is unavailable." });
  const d = await r.json();
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=600");
  res.status(200).json({ text: d.content.filter((b) => b.type === "text").map((b) => b.text).join("") });
}
