// Inside claude.ai the page asks Claude directly. On your own site it goes through the /api routes.
import { forecastPrompt } from "./prompt.js";
const read = async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); return d.text; };
export async function askText(prompt) {
  const sample = await window.claude?.use?.("sample");
  if (sample) return (await sample(prompt, { webSearch: true })).text;
  return read(await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prompt }) }));
}
export async function forecast(name, facts) {
  const sample = await window.claude?.use?.("sample");
  const t = sample ? (await sample(forecastPrompt(name, facts), { webSearch: true })).text : await read(await fetch(`/api/forecast?name=${encodeURIComponent(name)}`));
  return JSON.parse(t.slice(t.indexOf("{"), t.lastIndexOf("}") + 1));
}
