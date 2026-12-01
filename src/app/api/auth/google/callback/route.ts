import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

function redirectWithOAuthError(appUrl: string, kind: "error" | "token_error", reason?: string) {
  const url = new URL("/", appUrl);
  url.searchParams.set("google", kind);
  if (reason) url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (oauthError) {
    console.error(`[Google OAuth] Authorization error: ${oauthError}`);
    return redirectWithOAuthError(appUrl, "error", oauthError);
  }

  if (!code || !process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    const reason = !code ? "missing_code" : "missing_oauth_credentials";
    console.error(`[Google OAuth] Callback aborted: ${reason}`);
    return redirectWithOAuthError(appUrl, "error", reason);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${appUrl}/api/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const errData = (await tokenRes.json().catch(() => ({}))) as {
      error?: string;
      error_description?: string;
    };
    const reason = errData.error ?? `http_${tokenRes.status}`;
    console.error(
      `[Google OAuth] Token exchange failed (${tokenRes.status}): ${reason}`,
      errData.error_description ?? ""
    );
    return redirectWithOAuthError(appUrl, "token_error", reason);
  }

  const data = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope?: string;
  };
  const expiresAt = new Date(Date.now() + data.expires_in * 1000).toISOString();

  const sql = getDb();
  await sql`
    INSERT INTO oauth_tokens (provider, user_id, access_token, refresh_token, expires_at, scope)
    VALUES ('google', 'default-user', ${data.access_token}, ${data.refresh_token ?? null}, ${expiresAt}, ${data.scope ?? null})
    ON CONFLICT (provider, user_id)
    DO UPDATE SET
      access_token = EXCLUDED.access_token,
      refresh_token = COALESCE(EXCLUDED.refresh_token, oauth_tokens.refresh_token),
      expires_at = EXCLUDED.expires_at,
      scope = EXCLUDED.scope,
      updated_at = NOW()
  `;

  return NextResponse.redirect(`${appUrl}/?google=connected`);
}
