# Stock Predicter

## Put it online (no terminal needed)
1. Unzip, create a GitHub repository and drag the contents of `stock-predicter` into its upload page.
2. At vercel.com, import the repository. A site with ads needs the Pro plan.
3. Add the variables from `.env.example` in the project settings, then deploy.
4. Connect your own domain.

## Turn on ads
1. Apply at adsense.google.com with your domain.
2. Set `VITE_ADSENSE_CLIENT` (starts `ca-pub-`) and `VITE_ADSENSE_SLOT` (a display ad unit ID), then redeploy. `ads.txt` is created for you.
3. In AdSense, under Privacy & messaging, publish the European consent message.
4. Ads show once Google approves the site.

## Before launch
- Twelve Data: a Business plan is required to show prices publicly.
- Add your name, address and email in `privacy.html`.
- Add a platform rate limit on `/api/*` and a spending cap on the Anthropic key.
- Check several companies against their filings.

## Run on your computer
`npm install`, copy `.env.example` to `.env.local`, then `npx vercel dev`.

## Your own ads
Set `VITE_ADS_EMAIL` to show "Your ad here" banners that email you, until AdSense is set up.

## Live predictor
Without `VITE_TICK_URL` it asks Twelve Data for a quote every second during US market hours, which uses plan credits. For tick-by-tick updates set it to a stream such as `wss://ws.finnhub.io?token=KEY`. That key is visible to visitors, and you need a licence to show the prices.
