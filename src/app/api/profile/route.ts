import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { ensureDefaultUserProfile } from "@/lib/memory/mem0";

const profileUpdateSchema = z.object({
  displayName: z.string().min(1).max(100),
  youtubeChannelId: z.string().max(120).nullable().optional(),
  channelNiche: z.string().max(200).nullable().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
});

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ profile: null });
  }

  try {
    const profile = await ensureDefaultUserProfile("default-user");
    return NextResponse.json({ profile });
  } catch (err) {
    console.error("[Profile GET]", err);
    return NextResponse.json({ profile: null, error: "Failed to load user profile" }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not configured" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile payload" }, { status: 400 });
    }

    const { displayName, youtubeChannelId, channelNiche, preferences } = parsed.data;
    const sql = getDb();
    const rows = await sql`
      INSERT INTO user_profiles (id, display_name, youtube_channel_id, channel_niche, preferences, updated_at)
      VALUES (
        'default-user',
        ${displayName.trim()},
        ${youtubeChannelId?.trim() || null},
        ${channelNiche?.trim() || null},
        ${JSON.stringify(preferences ?? {})}::jsonb,
        NOW()
      )
      ON CONFLICT (id)
      DO UPDATE SET
        display_name = EXCLUDED.display_name,
        youtube_channel_id = EXCLUDED.youtube_channel_id,
        channel_niche = EXCLUDED.channel_niche,
        preferences = EXCLUDED.preferences,
        updated_at = NOW()
      RETURNING id, display_name, youtube_channel_id, channel_niche, preferences, updated_at
    `;

    return NextResponse.json({ saved: true, profile: rows[0] });
  } catch (err) {
    console.error("[Profile PUT]", err);
    return NextResponse.json({ error: "Failed to save user profile" }, { status: 500 });
  }
}
