import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ success: false, error: "Database not configured" }, { status: 500 });
  }

  try {
    const sql = getDb();
    await sql`
      DELETE FROM oauth_tokens 
      WHERE provider = 'google' AND user_id = 'default-user'
    `;
    return NextResponse.json({ success: true, message: "Google disconnected successfully" });
  } catch (err: any) {
    console.error("[Google Disconnect] Error removing token:", err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
