import crypto from "node:crypto";
import { NextResponse } from "next/server";

function signSession(secret: string): string {
  const payload = Buffer.from(JSON.stringify({ iat: Date.now() })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export async function GET(req: Request) {
  const pinRequired = Boolean(process.env.VISION_ACCESS_PIN && process.env.TOOL_APPROVAL_SECRET);
  const cookieHeader = req.headers.get("cookie") ?? "";
  const authenticated = !pinRequired || cookieHeader.includes("vision_session=");
  return NextResponse.json({ pinRequired, authenticated });
}

export async function POST(req: Request) {
  const { pin } = await req.json();
  const expectedPin = process.env.VISION_ACCESS_PIN;
  const secret = process.env.TOOL_APPROVAL_SECRET;

  if (!expectedPin || !secret) {
    return NextResponse.json({ authenticated: true });
  }
  if (pin !== expectedPin) {
    return NextResponse.json({ error: "Invalid Vision PIN" }, { status: 401 });
  }

  const res = NextResponse.json({ authenticated: true });
  res.cookies.set("vision_session", signSession(secret), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
