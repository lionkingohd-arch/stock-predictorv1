import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const client = loadEnv(mode, process.cwd()).VITE_ADSENSE_CLIENT;
  // Adds the AdSense script to the home page and writes ads.txt at build time.
  const adsense = client && {
    name: "adsense",
    transformIndexHtml: (html, { path }) => (path === "/index.html" ? [{ tag: "script", attrs: { async: true, crossorigin: "anonymous", src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}` }, injectTo: "head" }] : []),
    generateBundle() { this.emitFile({ type: "asset", fileName: "ads.txt", source: `google.com, ${client.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n` }); },
  };
  return { plugins: [react(), tailwind(), adsense], build: { rollupOptions: { input: ["index.html", "about.html", "privacy.html"] } } };
});
