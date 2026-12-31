// Real prices only, on your own site: a stream if VITE_TICK_URL is set, else one quote a second.
export function marketOpen() {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const minutes = +p.hour * 60 + +p.minute;
  return !["Sat", "Sun"].includes(p.weekday) && minutes >= 570 && minutes < 960;
}
export function startFeed(ticker, onTick, onStatus) {
  const url = import.meta.env.VITE_TICK_URL;
  if (url) { // Finnhub-style stream, for example wss://ws.finnhub.io?token=KEY
    const ws = new WebSocket(url);
    ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", symbol: ticker }));
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.type === "trade") m.data.forEach((t) => onTick(t.p, t.t)); };
    ws.onerror = () => onStatus("Price feed unavailable");
    return () => ws.close();
  }
  let stopped = false, id;
  const poll = async () => {
    if (!marketOpen()) onStatus("US market closed");
    else if (!document.hidden) {
      try {
        const r = await fetch(`/api/data?type=quote&ticker=${ticker}`), d = await r.json();
        if (!r.ok) throw new Error(d.error);
        onTick(d.price, Date.now());
      } catch { onStatus("Price feed unavailable"); }
    }
    if (!stopped) id = setTimeout(poll, 1000);
  };
  poll();
  return () => { stopped = true; clearTimeout(id); };
}
