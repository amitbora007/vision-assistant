import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkAllProvidersHealth } from "@/lib/ai/router";

export async function GET() {
  const aiHealth = await checkAllProvidersHealth();
  const hasAi = aiHealth.gemini.configured || aiHealth.groq.configured || aiHealth.openrouter.configured;

  const result = {
    google: {
      connected: false,
      expiresAt: null as string | null,
    },
    database: {
      connected: false,
      latencyMs: null as number | null,
    },
    mem0: {
      connected: Boolean(process.env.MEM0_API_KEY),
    },
    stocks: {
      connected: true, // Universal Yahoo Finance is always active, optionally backed by Finnhub/Massive
      provider: process.env.FINNHUB_API_KEY
        ? "Yahoo + Finnhub"
        : process.env.MASSIVE_API_KEY
        ? "Yahoo + Massive"
        : "Yahoo Finance (Global & NSE/BSE)",
    },
    gemini: {
      connected: hasAi,
      providers: aiHealth,
    },
  };

  if (process.env.DATABASE_URL) {
    try {
      const sql = getDb();
      const t0 = Date.now();
      const rows = await sql`
        SELECT provider, expires_at 
        FROM oauth_tokens 
        WHERE provider = 'google' AND user_id = 'default-user' 
        LIMIT 1
      `;
      result.database.connected = true;
      result.database.latencyMs = Date.now() - t0;

      if (rows[0]) {
        result.google.connected = true;
        result.google.expiresAt = rows[0].expires_at ? new Date(rows[0].expires_at).toISOString() : null;
      }
    } catch (err) {
      console.warn("[Connectors API] Database status check failed:", err);
    }
  }

  return NextResponse.json(result);
}
