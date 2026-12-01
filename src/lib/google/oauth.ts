import { getDb } from "@/lib/db";

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/youtube.force-ssl",
  "https://www.googleapis.com/auth/yt-analytics.readonly",
  "https://www.googleapis.com/auth/yt-analytics-monetary.readonly",
  "https://www.googleapis.com/auth/calendar",
].join(" ");

export async function getValidGoogleAccessToken(userId = "default-user"): Promise<string | null> {
  if (!process.env.DATABASE_URL) return null;
  const sql = getDb();
  const rows = await sql`
    SELECT access_token, refresh_token, expires_at
    FROM oauth_tokens
    WHERE provider = 'google' AND user_id = ${userId}
    LIMIT 1
  `;
  const row = rows[0] as { access_token: string; refresh_token: string | null; expires_at: string } | undefined;
  if (!row) return null;

  const expiresMs = new Date(row.expires_at).getTime();
  if (Date.now() < expiresMs - 60_000) {
    return row.access_token;
  }

  if (!row.refresh_token || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return null;
  }

  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: row.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) return null;

  const data = (await res.json()) as { access_token: string; expires_in: number };
  const newExpiry = new Date(Date.now() + data.expires_in * 1000).toISOString();
  await sql`
    UPDATE oauth_tokens
    SET access_token = ${data.access_token}, expires_at = ${newExpiry}, updated_at = NOW()
    WHERE provider = 'google' AND user_id = ${userId}
  `;
  return data.access_token;
}
