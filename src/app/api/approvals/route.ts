import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";

const approvalLogSchema = z.object({
  approvalId: z.string().min(1).max(200),
  toolName: z.string().min(1).max(120),
  arguments: z.unknown().default({}),
  decision: z.enum(["approved", "vetoed"]),
  reason: z.string().max(500).nullable().optional(),
});

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ logs: [] });
  }
  try {
    const sql = getDb();
    const logs = await sql`
      SELECT id, approval_id, tool_name, arguments, decision, reason, created_at
      FROM hitl_approval_logs
      WHERE user_id = 'default-user'
      ORDER BY created_at DESC
      LIMIT 25
    `;
    return NextResponse.json({ logs });
  } catch (err) {
    console.error("[Approvals GET]", err);
    return NextResponse.json({ logs: [], error: "Failed to fetch approval logs" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ saved: false, reason: "DATABASE_URL not configured" });
  }

  try {
    const body = await req.json();
    const parsed = approvalLogSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid approval log payload" }, { status: 400 });
    }

    const { approvalId, toolName, arguments: args, decision, reason } = parsed.data;
    const sql = getDb();
    const rows = await sql`
      INSERT INTO hitl_approval_logs (user_id, approval_id, tool_name, arguments, decision, reason)
      VALUES (
        'default-user',
        ${approvalId},
        ${toolName},
        ${JSON.stringify(args ?? {})}::jsonb,
        ${decision},
        ${reason ?? null}
      )
      RETURNING id, approval_id, tool_name, decision, created_at
    `;

    return NextResponse.json({ saved: true, log: rows[0] });
  } catch (err) {
    console.error("[Approvals POST]", err);
    return NextResponse.json({ error: "Failed to persist approval log" }, { status: 500 });
  }
}
