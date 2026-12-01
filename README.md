# VISION CORE — Autonomous AI Assistant

**Vision Core** is a personal AI operating system built with **Next.js 15 (App Router)**, **React 19**, **Vercel AI SDK 7**, **Neon PostgreSQL (`pgvector`)**, **Mem0**, **Google Workspace OAuth (YouTube & Calendar)**, **TradingView Lightweight Charts**, and **dynamic Streamable HTTP MCP integration**.

It pairs a cybernetic cockpit HUD with hands-free wake-word voice control, multi-provider LLM failover, hybrid vector memory, and Human-in-the-Loop (HITL) gated tool execution.

---

## Key Capabilities

- **Multi-Provider Cascading AI Router** (`src/lib/ai/router.ts`): Automatically fails over across **Google Gemini** (`VISION_GEMINI_MODEL` -> `GEMINI_FALLBACK_MODEL`) → **Groq** (`GROQ_MODEL`) → **OpenRouter** (`OPENROUTER_MODEL`) on missing keys, quota limits, or stream errors.
- **Hands-Free Voice Commander & Synthesizer** (`src/lib/voice/`):
  - Passive standby listening for wake phrases (`"wake up"`, `"hey vision"`, `"ok vision"`, etc.).
  - Natural silence detection for complete multi-phrase voice commands.
  - Physical `SpeechRecognition` suspension during TTS playback, post-speech acoustic cooldown, and residual echo filtering.
- **Dynamic MCP Server Integration** (`src/lib/mcp/registry.ts`): Connect remote Streamable HTTP MCP servers via chat (`registerMcpServer`) or Neon `mcp_servers` with SSRF protection and SHA-256 tool-drift verification.
- **Human-in-the-Loop (HITL) Security & Audit Trail**:
  - Mutating tools pause for explicit **Authorize Execution** / **Veto Action** confirmation in the UI (`OperationCard`).
  - Decisions are persisted to `hitl_approval_logs` in Neon PostgreSQL via `/api/approvals`.
- **Hybrid Long-Term Memory** (`src/lib/memory/mem0.ts`):
  - **Neon `user_profiles`**: Stores display name, YouTube channel ID, niche, and preferences.
  - **Neon `memory_vectors` (`vector(768)`)**: Semantic cosine-similarity search and persistence using Gemini Embeddings with a deterministic local 768-d fallback.
  - **Mem0 Cloud**: Optional semantic memory layer when `MEM0_API_KEY` is configured.
- **Built-in Domain Tools** (`src/lib/tools/vision-tools.ts`):
  - **Global & Indian Market Research** (`getStockResearch` + `/api/stocks`): Live quotes, OHLC candles, SMA-20, and RSI-14 for US equities and NSE/BSE tickers (e.g., `RELIANCE.NS`, `TCS.NS`, `^NSEI`, `^BSESN`).
  - **YouTube & Calendar**: Channel overview, 28-day analytics, pending comment draft management, and Google Calendar event/Meet creation.
  - **Meeting Capture**: Screen/audio meeting summarization saved to `meeting_notes`.
- **PIN-Gated Middleware Auth** (`src/middleware.ts`): Protects `/api/*` endpoints using HMAC-SHA256 signed `vision_session` cookies when `VISION_ACCESS_PIN` and `TOOL_APPROVAL_SECRET` are set.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router + Turbopack), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Lucide React, TradingView Lightweight Charts |
| **AI Orchestration** | Vercel AI SDK (`ai` v7, `@ai-sdk/react`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/mcp`) |
| **Database & Vectors** | Neon Serverless PostgreSQL (`@neondatabase/serverless`) + `pgvector` |
| **Semantic Memory** | Neon `memory_vectors` (`vector(768)`) + Mem0 (`mem0ai`) |
| **Validation** | Zod v4 |

---

## Quick Start

### 1. Prerequisites
- **Node.js 22+** (`engines.node >= 22.0.0`)
- A **Neon PostgreSQL** database with `pgvector` enabled
- At least one LLM provider API key (**Google AI Studio**, **Groq**, or **OpenRouter**)

### 2. Install Dependencies

```bash
npm install
```

### 3. Initialize the Neon Database

Open your **Neon SQL Editor** and execute the entire [`db/schema.sql`](./db/schema.sql) script. This creates:
- `user_profiles`
- `oauth_tokens`
- `mcp_servers`
- `youtube_comment_drafts`
- `meeting_notes`
- `hitl_approval_logs`
- `memory_vectors`

### 4. Configure Environment Variables

Copy `.env.example` to `.env` (or `.env.local`) and fill in your credentials:

```bash
cp .env.example .env
```

Generate a 64-character hex secret for `TOOL_APPROVAL_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

#### Environment Variables Reference

| Variable | Required | Description |
| :--- | :--- | :--- |
| `TOOL_APPROVAL_SECRET` | Yes | 32+ char (64 hex recommended) HMAC secret for session cookies & HITL approvals |
| `VISION_ACCESS_PIN` | Recommended | Personal PIN required to unlock the UI and `/api/*` routes |
| `DATABASE_URL` | Yes | Neon PostgreSQL connection string (`?sslmode=require`) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Optional* | Google Gemini API key |
| `GROQ_GENERATIVE_AI_API_KEY` | Optional* | Groq API key (fallback or primary if Gemini fails/omitted) |
| `OPENROUTER_GENERATIVE_AI_API_KEY` | Optional* | OpenRouter API key (universal fallback) |
| `VISION_GEMINI_MODEL` | Optional | Primary Gemini model (app-scoped to avoid collisions with global shell `GEMINI_MODEL`) |
| `GEMINI_FALLBACK_MODEL` | Optional | Secondary Gemini model before failing over to Groq |
| `GROQ_MODEL` | Optional | Groq model ID (e.g., `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`) |
| `OPENROUTER_MODEL` | Optional | OpenRouter model ID (e.g., `nvidia/nemotron-3-ultra:free`) |
| `MEM0_API_KEY` | Optional | Mem0 Cloud API key for external long-term memory |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth 2.0 Client ID (YouTube & Calendar) |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth 2.0 Client Secret |
| `NEXT_PUBLIC_APP_URL` | Optional | Base app URL (defaults to `http://localhost:3000`) |
| `FINNHUB_API_KEY` | Optional | Finnhub stock market API key |
| `MASSIVE_API_KEY` | Optional | Massive (Polygon) stock market API key |

*\*At least one AI provider key (`GOOGLE_GENERATIVE_AI_API_KEY`, `GROQ_GENERATIVE_AI_API_KEY`, or `OPENROUTER_GENERATIVE_AI_API_KEY`) must be set.*

> **Note on shell `GEMINI_MODEL` collisions**: Next.js does not override pre-existing shell environment variables with `.env` values. Use `VISION_GEMINI_MODEL` in `.env` so global exports such as `export GEMINI_MODEL="..."` in `~/.bashrc` do not shadow your app configuration.

### 5. Verify & Run

```bash
npm run typecheck
npm run dev
```

Open `http://localhost:3000`, enter your `VISION_ACCESS_PIN`, and interact via text or say **"Wake up"** for voice mode.

---

## Connecting MCP Servers

Vision Core dynamically loads enabled **Streamable HTTP MCP** servers from Neon PostgreSQL on every `/api/chat` request via `loadDynamicMcpTools()` in `src/lib/mcp/registry.ts`.

### Option A: Register via Chat or Voice (`registerMcpServer`)
Ask Vision Core directly in the Command Bar:

> *"Connect an MCP server named `my-tools` at `https://your-mcp-server.example.com/mcp`"*

Because `registerMcpServer` is HITL-gated (`needsApproval: true`), an **Operation Card** will appear requesting authorization. Click **Authorize Execution** to persist the server in `mcp_servers`.

### Option B: Insert Directly in Neon SQL Editor

```sql
INSERT INTO mcp_servers (name, url, enabled)
VALUES ('my-tools', 'https://your-mcp-server.example.com/mcp', TRUE);
```

On the next chat turn, Vision Core connects, fetches the remote tool definitions, saves their SHA-256 signature to `tool_fingerprint`, and exposes the tools to the active LLM.

### MCP Security Rules & Current Limitations

1. **Streamable HTTP over HTTPS only (`guardedFetch` in `src/lib/security/approval.ts`)**:
   - Only `https://` endpoints are permitted (`http://` is blocked).
   - Loopback and private network hosts (`localhost`, `127.0.0.1`, `::1`, `0.0.0.0`, `169.254.169.254`, `10.*`, `192.168.*`, `172.16–31.*`) and cross-origin HTTP redirects (`redirect: "error"`) are blocked to prevent SSRF.
   - Requests time out after **10 seconds**.
   - Local `stdio` MCP commands (`npx ...`) are not supported directly; to test a local HTTP MCP server, expose it through an HTTPS tunnel (e.g., Cloudflare Tunnel or ngrok).
2. **Authentication headers (`Bearer` tokens)**:
   - Open the **TOOL MATRIX** tab -> **MCP Server Connections** -> **Set Bearer Token** to store an encrypted (`AES-256-GCM`) Authorization token for any registered MCP server (such as GitHub Copilot MCP at `https://api.githubcopilot.com/mcp/`).
   - Or configure tokens via environment variables: `MCP_<SERVER_NAME>_TOKEN` (e.g., `MCP_GITHUB_TOKEN`) or `GITHUB_TOKEN` / `GITHUB_PERSONAL_ACCESS_TOKEN`.
3. **Tool-fingerprint drift protection**:
   - After initial connection, Vision Core hashes the server's sorted tool names (`tool_fingerprint`). If the remote server adds, removes, or renames tools, `loadDynamicMcpTools()` skips it with `[MCP Security] Tool drift detected`. Click **Trust Tools** in the **TOOL MATRIX** tab or reset it in Neon:
     ```sql
     UPDATE mcp_servers SET tool_fingerprint = NULL WHERE name = 'my-tools';
     ```

---

## Google Workspace OAuth Setup (YouTube & Calendar)

1. In [Google Cloud Console](https://console.cloud.google.com), enable:
   - **YouTube Data API v3**
   - **YouTube Analytics API**
   - **Google Calendar API**
2. Configure the **OAuth Consent Screen** and add your Google account under **Test Users** if the app is in Testing mode.
3. Create an **OAuth 2.0 Client ID** (Web application) and register these **Authorized Redirect URIs**:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Production: `https://<your-domain>/api/auth/google/callback`
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `NEXT_PUBLIC_APP_URL` in `.env`.
5. Click **Connect Google** in the Vision Core header.
   - If you see `token_error` (`invalid_client`), verify `GOOGLE_CLIENT_SECRET` in `.env` matches an active secret in Google Cloud Console and restart the server.

---

## Architecture & Project Structure

```text
├── db/
│   └── schema.sql                       # Neon PostgreSQL + pgvector schema
├── public/                              # PWA icons and service worker
└── src/
    ├── middleware.ts                    # HMAC session verification for /api/*
    ├── app/
    │   ├── api/
    │   │   ├── approvals/route.ts       # HITL audit logs (hitl_approval_logs)
    │   │   ├── auth/                    # PIN auth + Google OAuth routes
    │   │   ├── chat/route.ts            # Streaming AI chat + tools + MCP + memory
    │   │   ├── connectors/route.ts      # Live service & provider health check
    │   │   ├── meetings/summarize/      # Meeting transcript summarization + persistence
    │   │   ├── memory/route.ts          # Neon pgvector memory read/write
    │   │   ├── profile/route.ts         # Neon user_profiles CRUD
    │   │   └── stocks/route.ts          # Market quotes & candlestick data
    │   └── page.tsx                     # Entry point rendering VisionCoreShell
    ├── components/vision-core/          # Cockpit HUD, Mind Stone Core, Telemetry, Memory Cortex
    └── lib/
        ├── ai/router.ts                 # Multi-provider failover (Gemini -> Groq -> OpenRouter)
        ├── db.ts                        # Neon serverless client
        ├── google/oauth.ts              # Google token lookup & refresh
        ├── mcp/registry.ts              # Dynamic HTTP MCP client loader + drift guard
        ├── memory/mem0.ts               # Mem0 + Neon pgvector + user_profiles integration
        ├── security/approval.ts         # HMAC helpers + SSRF guardedFetch
        ├── stocks/service.ts            # Yahoo/Finnhub/Massive + SMA/RSI calculations
        ├── tools/vision-tools.ts        # AI SDK tool registry
        └── voice/                       # Web Speech recognition & synthesis wrappers
```

---

## Available Scripts

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `npm run dev` | `next dev --turbopack` | Start local development server on port `3000` |
| `npm run build` | `next build` | Build production bundle |
| `npm run start` | `next start` | Serve production build |
| `npm run typecheck` | `tsc --noEmit` | Run strict TypeScript type check |
| `npm run lint` | `next lint` | Run ESLint checks |

---

## Production Deployment (Vercel)

1. Push the repository to GitHub (`.env` and `.env.*` are excluded by `.gitignore`).
2. Import the repository at [vercel.com/new](https://vercel.com/new).
3. Add all environment variables from `.env.example` under **Project Settings -> Environment Variables**, setting `NEXT_PUBLIC_APP_URL` to your `https://<your-app>.vercel.app` URL.
4. Add `https://<your-app>.vercel.app/api/auth/google/callback` to your Google Cloud OAuth Authorized Redirect URIs.
5. Deploy. Users can install the PWA on mobile via **Add to Home Screen** in Safari/Chrome.

For a shorter step-by-step checklist, see [`SETUP_GUIDE.md`](./SETUP_GUIDE.md).
