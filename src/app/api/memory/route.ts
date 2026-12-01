import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { saveVisionMemory } from "@/lib/memory/mem0";

const addMemorySchema = z.object({
  content: z.string().min(2).max(2000),
});

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ memories: [], totalCount: 0 });
  }

  try {
    const sql = getDb();
    const [memories, countRows] = await Promise.all([
      sql`
        SELECT id, content, metadata, created_at
        FROM memory_vectors
        WHERE user_id = 'default-user'
        ORDER BY created_at DESC
        LIMIT 20
      `,
      sql`
        SELECT COUNT(*)::int AS total
        FROM memory_vectors
        WHERE user_id = 'default-user'
      `,
    ]);

    return NextResponse.json({
      memories,
      totalCount: Number(countRows[0]?.total ?? memories.length),
    });
  } catch (err) {
    console.error("[Memory GET]", err);
    return NextResponse.json({ memories: [], totalCount: 0, error: "Failed to fetch vector memories" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not configured" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const parsed = addMemorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid memory content" }, { status: 400 });
    }

    await saveVisionMemory([{ role: "user", content: parsed.data.content.trim() }]);
    return NextResponse.json({ saved: true });
  } catch (err) {
    console.error("[Memory POST]", err);
    return NextResponse.json({ error: "Failed to store vector memory" }, { status: 500 });
  }
}
