import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = new Set(["/api/auth", "/manifest.webmanifest", "/sw.js", "/icon-192.png", "/icon-512.png"]);

async function verifySessionToken(token: string, secret: string): Promise<boolean> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const expectedBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const expectedHex = Array.from(new Uint8Array(expectedBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return expectedHex === sig;
}

export async function middleware(req: NextRequest) {
  const pin = process.env.VISION_ACCESS_PIN;
  const secret = process.env.TOOL_APPROVAL_SECRET;
  if (!pin || !secret) return NextResponse.next();

  const { pathname } = req.nextUrl;
  if (
    PUBLIC_PATHS.has(pathname) ||
    pathname.startsWith("/api/auth") ||
    pathname === "/api/connectors" ||
    pathname === "/api/stocks" ||
    pathname.startsWith("/_next/")
  ) {
    return NextResponse.next();
  }

  const cookie = req.cookies.get("vision_session")?.value;
  if (cookie && (await verifySessionToken(cookie, secret))) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized. Sign in with your Vision PIN." }, { status: 401 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
