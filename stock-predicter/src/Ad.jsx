import { useEffect, useRef } from "react";
const client = import.meta.env.VITE_ADSENSE_CLIENT, slot = import.meta.env.VITE_ADSENSE_SLOT, email = import.meta.env.VITE_ADS_EMAIL;

// AdSense when configured; otherwise your own "advertise here" banner.
export default function Ad({ box }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.dataset.pushed) return;
    el.dataset.pushed = "1";
    try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { /* ad blocked */ }
  }, []);
  const adsense = client && slot;
  if (!adsense && !email && !import.meta.env.VITE_PREVIEW) return null;
  return (
    <aside className="my-6" aria-label="Advertisement">
      <p className="text-xs text-neutral-600 mb-1">Advertisements</p>
      {adsense
        ? <ins ref={ref} className="adsbygoogle" style={{ display: "block", minHeight: box ? 250 : 100 }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
        : <a href={email ? `mailto:${email}?subject=Advertising` : undefined} className={"grid place-content-center text-center border bg-neutral-100 " + (box ? "h-64" : "h-24")}>
            <b className="text-lg">Your ad here</b>
            <span className="text-sm text-neutral-600">{box ? "Square banner" : "Wide banner"} on Stock Predicter</span>
          </a>}
    </aside>
  );
}
