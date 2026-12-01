# Step-by-Step Setup & Deployment Guide

Follow these steps in order to run Vision locally, push to GitHub, deploy to Vercel Hobby ($0/mo), and install it on your phone.

## Step 1: Prerequisites (Free Accounts)
1. **Node.js 22+** installed locally (`node -v`).
2. **Neon** ([neon.com](https://neon.com)) — Free Postgres + `pgvector` database.
3. **Google AI Studio** ([aistudio.google.com](https://aistudio.google.com)) — Free `GOOGLE_GENERATIVE_AI_API_KEY`.
4. **Google Cloud Console** ([console.cloud.google.com](https://console.cloud.google.com)) — OAuth Client ID/Secret with YouTube Data v3, YouTube Analytics, and Google Calendar APIs enabled.
5. **Mem0** ([mem0.ai](https://mem0.ai)) — Free tier `MEM0_API_KEY`.
6. **Finnhub** ([finnhub.io](https://finnhub.io)) and/or **Massive** ([massive.com](https://massive.com)) — Free stock data API keys.

## Step 2: Initialize the Database (Neon)
1. Create a free Neon project and copy your `DATABASE_URL`.
2. Open the **Neon SQL Editor** and paste the entire contents of `db/schema.sql`, then click **Run**.

## Step 3: Configure Environment Variables
1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Generate a 64-character `TOOL_APPROVAL_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Set `VISION_ACCESS_PIN` to a personal PIN/passphrase so only you can unlock Vision.
4. Fill in `DATABASE_URL`, `GOOGLE_GENERATIVE_AI_API_KEY`, `MEM0_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `FINNHUB_API_KEY`.
5. In Google Cloud Console -> OAuth 2.0 Credentials, add Authorized Redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (local)
   - `https://<your-vercel-domain>.vercel.app/api/auth/google/callback` (production)

## Step 4: Install, Verify & Run Locally
```bash
npm install
npm run typecheck
npm run build
npm run dev
```
Open `http://localhost:3000`, enter your `VISION_ACCESS_PIN`, and click **Connect Google** in the top bar to authorize YouTube & Calendar.

## Step 5: Push to Your GitHub Repository
```bash
git init
git add .
git commit -m "Initial Vision AI Assistant ($0/mo stack)"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/<YOUR_REPO>.git
git push -u origin main
```

## Step 6: Deploy to Vercel Hobby ($0/mo)
1. Go to [vercel.com/new](https://vercel.com/new) and import your GitHub repository.
2. Add every variable from `.env.local` under **Project Settings -> Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your `https://...vercel.app` URL).
3. Click **Deploy**.

## Step 7: Install on Your Phone Like an App
* **iPhone (Safari):** Open your Vercel URL -> tap **Share** -> **Add to Home Screen**.
* **Android (Chrome):** Open your Vercel URL -> tap the **Install App** prompt (or menu -> **Add to Home screen**).
