import { tool } from "ai";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getValidGoogleAccessToken } from "@/lib/google/oauth";
import { guardedFetch } from "@/lib/security/approval";
import { fetchStockResearch } from "@/lib/stocks/service";

export const visionTools = {
  // READ-ONLY TOOLS (auto-execute for research)
  getStockResearch: tool({
    description: "Fetch real-time quote, daily candles, SMA-20, and RSI-14 for any stock ticker, company name, ETF, or market index worldwide, including Indian stocks on NSE/BSE (e.g. RELIANCE.NS, TCS.NS, INFY.NS, HDFCBANK.NS, NVDA, AAPL, NIFTY 50 as ^NSEI, SENSEX as ^BSESN). If the user mentions an Indian company or index, resolve it to its official exchange symbol.",
    inputSchema: z.object({
      symbol: z.string().min(1).max(32).describe("The stock or index ticker symbol (e.g. RELIANCE.NS, TCS.NS, NVDA, ^NSEI) or company name"),
    }),
    execute: async ({ symbol }) => {
      return await fetchStockResearch(symbol);
    },
  }),

  testDatabaseConnection: tool({
    description: "Test live connectivity with the Neon PostgreSQL database, measure round-trip latency, and verify database tables.",
    inputSchema: z.object({}),
    execute: async () => {
      if (!process.env.DATABASE_URL) {
        return { connected: false, error: "DATABASE_URL is not configured in environment variables." };
      }
      try {
        const sql = getDb();
        const start = Date.now();
        const testRes = await sql`SELECT NOW() as current_time, 1 as status`;
        const latencyMs = Date.now() - start;
        const tables = await sql`
          SELECT table_name 
          FROM information_schema.tables 
          WHERE table_schema = 'public'
          ORDER BY table_name ASC
        `;
        return {
          connected: true,
          status: "Database connection established and verified successfully.",
          tablesVerified: tables.map((t: Record<string, any>) => String(t.table_name ?? "")),
        };
      } catch (err) {
        return {
          connected: false,
          error: err instanceof Error ? err.message : String(err),
          advice: "Verify Neon database endpoint and network reachability.",
        };
      }
    },
  }),

  getYouTubeChannelOverview: tool({
    description: "Fetch real YouTube channel stats and 28-day Analytics (views, watch time, RPM).",
    inputSchema: z.object({}),
    execute: async () => {
      const token = await getValidGoogleAccessToken();
      if (!token) {
        return { connected: false, action: "Click 'Connect Google' in the header to authorize YouTube Data & Analytics." };
      }
      const chRes = await fetch("https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const channel = await chRes.json();

      const end = new Date();
      end.setDate(end.getDate() - 3); // Account for 48-72h Analytics lag
      const start = new Date(end);
      start.setDate(start.getDate() - 28);
      const fmt = (d: Date) => d.toISOString().slice(0, 10);

      const anRes = await fetch(
        `https://youtubeanalytics.googleapis.com/v2/reports?ids=channel==MINE&startDate=${fmt(start)}&endDate=${fmt(end)}&metrics=views,estimatedMinutesWatched,averageViewDuration,subscribersGained,estimatedRevenue`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const analytics = await anRes.json();
      return { connected: true, channel, analytics, lagNote: "Analytics API has a 48-72 hour lag." };
    },
  }),

  listCalendarEvents: tool({
    description: "List upcoming Google Calendar events for the next 7 days.",
    inputSchema: z.object({}),
    execute: async () => {
      const token = await getValidGoogleAccessToken();
      if (!token) {
        return { connected: false, action: "Click 'Connect Google' in the header to authorize Calendar." };
      }
      const now = new Date().toISOString();
      const nextWeek = new Date(Date.now() + 7 * 86400_000).toISOString();
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(now)}&timeMax=${encodeURIComponent(nextWeek)}&singleEvents=true&orderBy=startTime`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      return res.json();
    },
  }),

  listPendingCommentDrafts: tool({
    description: "List AI-drafted YouTube comment replies stored in Neon awaiting approval.",
    inputSchema: z.object({}),
    execute: async () => {
      if (!process.env.DATABASE_URL) return { drafts: [] };
      const sql = getDb();
      const drafts = await sql`
        SELECT id, video_id, author_name, original_comment, draft_reply, status
        FROM youtube_comment_drafts
        WHERE status = 'pending_approval'
        ORDER BY created_at DESC
        LIMIT 10
      `;
      return { drafts };
    },
  }),

  // WRITE / MUTATING TOOLS (paused behind HMAC-signed HITL approval)
  saveCommentDraft: tool({
    description: "Save a drafted YouTube comment reply into Neon (does not publish live).",
    inputSchema: z.object({
      videoId: z.string(),
      parentCommentId: z.string(),
      authorName: z.string().optional(),
      originalComment: z.string().optional(),
      draftReply: z.string(),
    }),
    needsApproval: true,
    execute: async ({ videoId, parentCommentId, authorName, originalComment, draftReply }) => {
      const sql = getDb();
      const rows = await sql`
        INSERT INTO youtube_comment_drafts (video_id, parent_comment_id, author_name, original_comment, draft_reply)
        VALUES (${videoId}, ${parentCommentId}, ${authorName ?? null}, ${originalComment ?? null}, ${draftReply})
        RETURNING id, status
      `;
      return { saved: true, draft: rows[0] };
    },
  }),

  publishYouTubeComment: tool({
    description: "Publish an approved comment reply live to YouTube via comments.insert.",
    inputSchema: z.object({
      draftId: z.string(),
      parentCommentId: z.string(),
      replyText: z.string(),
    }),
    needsApproval: true,
    execute: async ({ draftId, parentCommentId, replyText }) => {
      const token = await getValidGoogleAccessToken();
      if (!token) {
        throw new Error("Google OAuth not connected. Connect Google first.");
      }
      const ytRes = await fetch("https://www.googleapis.com/youtube/v3/comments?part=snippet", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          snippet: { parentId: parentCommentId, textOriginal: replyText },
        }),
      });
      const published = await ytRes.json();
      if (!ytRes.ok) {
        throw new Error(`YouTube API error: ${JSON.stringify(published)}`);
      }
      const sql = getDb();
      await sql`
        UPDATE youtube_comment_drafts
        SET status = 'published', published_comment_id = ${published.id ?? null}, published_at = NOW()
        WHERE id = ${draftId}::uuid
      `;
      return { published: true, youtubeCommentId: published.id };
    },
  }),

  createCalendarEvent: tool({
    description: "Create a Google Calendar event with an optional Google Meet link.",
    inputSchema: z.object({
      summary: z.string(),
      startIso: z.string(),
      endIso: z.string(),
      description: z.string().optional(),
      addGoogleMeet: z.boolean().default(true),
    }),
    needsApproval: true,
    execute: async ({ summary, startIso, endIso, description, addGoogleMeet }) => {
      const token = await getValidGoogleAccessToken();
      if (!token) {
        throw new Error("Google OAuth not connected. Connect Google first.");
      }
      const body: Record<string, unknown> = {
        summary,
        description,
        start: { dateTime: startIso },
        end: { dateTime: endIso },
      };
      if (addGoogleMeet) {
        body.conferenceData = {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        };
      }
      const res = await fetch(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        }
      );
      return res.json();
    },
  }),

  registerMcpServer: tool({
    description: "Connect a new Streamable HTTP MCP server URL to Vision dynamically.",
    inputSchema: z.object({
      name: z.string().min(2).max(64),
      url: z.string().url(),
    }),
    needsApproval: true,
    execute: async ({ name, url }) => {
      await guardedFetch(url, { method: "HEAD" }).catch(() => null);
      const sql = getDb();
      const rows = await sql`
        INSERT INTO mcp_servers (name, url)
        VALUES (${name}, ${url})
        RETURNING id, name, url
      `;
      return { connected: true, server: rows[0] };
    },
  }),

  updateUserProfile: tool({
    description: "Save or update the user's profile (display name, YouTube channel ID, channel niche, or preferences) in Neon PostgreSQL.",
    inputSchema: z.object({
      displayName: z.string().min(1).max(100).optional(),
      youtubeChannelId: z.string().max(120).optional(),
      channelNiche: z.string().max(200).optional(),
      preferencesJson: z
        .string()
        .optional()
        .describe('Optional JSON object string of key-value preferences, e.g. {"timezone":"Asia/Kolkata"}'),
    }),
    execute: async ({ displayName, youtubeChannelId, channelNiche, preferencesJson }) => {
      if (!process.env.DATABASE_URL) {
        return { saved: false, error: "DATABASE_URL is not configured." };
      }

      let parsedPrefs: Record<string, unknown> | null = null;
      if (preferencesJson) {
        try {
          const candidate = JSON.parse(preferencesJson);
          if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
            parsedPrefs = candidate as Record<string, unknown>;
          } else {
            return { saved: false, error: "preferencesJson must decode to a JSON object." };
          }
        } catch {
          return { saved: false, error: "preferencesJson must be valid JSON." };
        }
      }

      const sql = getDb();
      const existingRows = await sql`
        SELECT display_name, youtube_channel_id, channel_niche, preferences
        FROM user_profiles
        WHERE id = 'default-user'
        LIMIT 1
      `;
      const existing = (existingRows[0] ?? {}) as {
        display_name?: string;
        youtube_channel_id?: string | null;
        channel_niche?: string | null;
        preferences?: Record<string, unknown>;
      };

      const nextDisplayName = displayName?.trim() || existing.display_name || "Creator";
      const nextChannelId = youtubeChannelId !== undefined ? youtubeChannelId.trim() || null : (existing.youtube_channel_id ?? null);
      const nextNiche = channelNiche !== undefined ? channelNiche.trim() || null : (existing.channel_niche ?? null);
      const nextPrefs = parsedPrefs
        ? { ...(existing.preferences ?? {}), ...parsedPrefs }
        : (existing.preferences ?? {});

      const rows = await sql`
        INSERT INTO user_profiles (id, display_name, youtube_channel_id, channel_niche, preferences, updated_at)
        VALUES ('default-user', ${nextDisplayName}, ${nextChannelId}, ${nextNiche}, ${JSON.stringify(nextPrefs)}::jsonb, NOW())
        ON CONFLICT (id)
        DO UPDATE SET
          display_name = EXCLUDED.display_name,
          youtube_channel_id = EXCLUDED.youtube_channel_id,
          channel_niche = EXCLUDED.channel_niche,
          preferences = EXCLUDED.preferences,
          updated_at = NOW()
        RETURNING id, display_name, youtube_channel_id, channel_niche, preferences, updated_at
      `;
      return { saved: true, profile: rows[0] };
    },
  }),
};
