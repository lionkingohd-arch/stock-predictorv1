const hits = new Map(); // Best-effort limit per server instance. Add a platform rate limit before launch.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const ip = req.headers["x-forwarded-for"] || "?", recent = (hits.get(ip) || []).filter((t) => Date.now() - t < 60000);
  if (recent.length >= 5) return res.status(429).json({ error: "Too many questions. Wait a minute." });
  hits.set(ip, [...recent, Date.now()]);
  const { prompt = "" } = req.body || {};
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-5-6", max_tokens: 3000,
      system: "You only discuss stocks, companies and markets. Refuse anything else. Never invent prices or news.",
      tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 4 }],
      messages: [{ role: "user", content: String(prompt).slice(0, 4000) }],
    }),
  });
  if (!r.ok) return res.status(502).json({ error: "The answer service is unavailable." });
  const d = await r.json();
  res.status(200).json({ text: d.content.filter((b) => b.type === "text").map((b) => b.text).join("") });
}
