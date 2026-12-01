import MemoryClient from "mem0ai";
import { getDb } from "@/lib/db";

const VECTOR_DIMENSIONS = 768;

/**
 * Deterministic L2-normalized 768-dimensional semantic projection vector
 * using word unigrams, word bigrams, and character trigrams.
 * Used as an offline/cloud-free fallback when external embedding APIs are unavailable.
 */
function buildLocalSemanticVector768(text: string): number[] {
  const vec = new Float64Array(VECTOR_DIMENSIONS);
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    vec[0] = 1;
    return Array.from(vec);
  }

  const words = normalized.split(" ").filter(Boolean);
  const features: Array<{ token: string; weight: number }> = [];

  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    features.push({ token: `w:${w}`, weight: 1.5 });
    if (i + 1 < words.length) {
      features.push({ token: `bg:${w}_${words[i + 1]}`, weight: 2.0 });
    }
    if (w.length >= 3) {
      for (let j = 0; j <= w.length - 3; j++) {
        features.push({ token: `c3:${w.slice(j, j + 3)}`, weight: 0.4 });
      }
    }
  }

  for (const { token, weight } of features) {
    let h1 = 2166136261;
    let h2 = 5381;
    for (let i = 0; i < token.length; i++) {
      const code = token.charCodeAt(i);
      h1 ^= code;
      h1 = Math.imul(h1, 16777619);
      h2 = ((h2 << 5) + h2 + code) | 0;
    }
    const idx1 = (h1 >>> 0) % VECTOR_DIMENSIONS;
    const idx2 = (h2 >>> 0) % VECTOR_DIMENSIONS;
    const sign1 = (h1 & 1) === 0 ? 1 : -1;
    const sign2 = (h2 & 1) === 0 ? 1 : -1;
    vec[idx1] += sign1 * weight;
    vec[idx2] += sign2 * (weight * 0.7);
  }

  let normSq = 0;
  for (let i = 0; i < VECTOR_DIMENSIONS; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq) || 1;
  const result = new Array<number>(VECTOR_DIMENSIONS);
  for (let i = 0; i < VECTOR_DIMENSIONS; i++) {
    result[i] = Number((vec[i] / norm).toFixed(6));
  }
  return result;
}

/**
 * Generates a 768-dimensional embedding vector using Gemini Embedding API when
 * available, falling back cleanly to the deterministic local 768-d vector.
 */
export async function generate768Embedding(
  text: string
): Promise<{ vector: number[]; source: "gemini-embedding" | "local-semantic-768" }> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (apiKey && apiKey.trim().length > 0) {
    for (const model of ["text-embedding-004", "gemini-embedding-001"]) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${apiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: { parts: [{ text: text.slice(0, 4000) }] },
              outputDimensionality: VECTOR_DIMENSIONS,
            }),
            signal: AbortSignal.timeout(4000),
          }
        );
        if (res.ok) {
          const data = (await res.json()) as { embedding?: { values?: number[] } };
          const values = data.embedding?.values;
          if (Array.isArray(values) && values.length === VECTOR_DIMENSIONS) {
            return { vector: values, source: "gemini-embedding" };
          }
        }
      } catch {
        // Cascade to next model or local 768-d fallback
      }
    }
  }

  return {
    vector: buildLocalSemanticVector768(text),
    source: "local-semantic-768",
  };
}

function toPgVectorLiteral(vector: number[]): string {
  return `[${vector.map((v) => (Number.isFinite(v) ? v.toFixed(6) : "0")).join(",")}]`;
}

export async function ensureDefaultUserProfile(userId = "default-user") {
  if (!process.env.DATABASE_URL) return null;
  const sql = getDb();
  await sql`
    INSERT INTO user_profiles (id, display_name)
    VALUES (${userId}, 'Creator')
    ON CONFLICT (id) DO NOTHING
  `;
  const rows = await sql`
    SELECT id, display_name, youtube_channel_id, channel_niche, preferences, updated_at
    FROM user_profiles
    WHERE id = ${userId}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function getVisionMemoryContext(query: string, userId = "default-user"): Promise<string> {
  const parts: string[] = [];
  const tasks: Array<Promise<void>> = [];

  if (process.env.DATABASE_URL) {
    tasks.push(
      (async () => {
        try {
          const profile = await ensureDefaultUserProfile(userId);
          if (profile) {
            parts.push(
              `User Profile: ${JSON.stringify({
                display_name: profile.display_name,
                youtube_channel_id: profile.youtube_channel_id,
                channel_niche: profile.channel_niche,
                preferences: profile.preferences,
              })}`
            );
          }
        } catch (err) {
          console.error("[Neon Profile]", err);
        }
      })()
    );

    tasks.push(
      (async () => {
        try {
          const sql = getDb();
          const { vector } = await generate768Embedding(query);
          const vectorLiteral = toPgVectorLiteral(vector);
          const rows = (await sql`
            SELECT content
            FROM memory_vectors
            WHERE user_id = ${userId} AND embedding IS NOT NULL
            ORDER BY embedding <=> ${vectorLiteral}::vector ASC
            LIMIT 5
          `) as Array<{ content: string }>;

          if (rows.length > 0) {
            const lines = rows.map((r) => `- ${r.content}`).filter(Boolean);
            if (lines.length > 0) {
              parts.push(`Neon Vector Memories:\n${lines.join("\n")}`);
            }
          }
        } catch (err) {
          console.error("[Neon Memory Vectors Search]", err);
        }
      })()
    );
  }

  if (process.env.MEM0_API_KEY) {
    tasks.push(
      (async () => {
        try {
          const mem0 = new MemoryClient({ apiKey: process.env.MEM0_API_KEY! });
          const response = await mem0.search(query, { filters: { user_id: userId }, topK: 6 });
          const results = Array.isArray(response) ? response : (response?.results ?? []);
          if (Array.isArray(results) && results.length > 0) {
            const lines = results.map((r: { memory?: string }) => `- ${r.memory ?? ""}`).filter(Boolean);
            if (lines.length > 0) {
              parts.push(`Long-Term Memories:\n${lines.join("\n")}`);
            }
          }
        } catch (err) {
          console.error("[Mem0 Search]", err);
        }
      })()
    );
  }

  await Promise.all(tasks);
  return parts.join("\n\n");
}

export async function saveVisionMemory(
  messages: Array<{ role: "user" | "assistant"; content: string }>,
  userId = "default-user"
) {
  const tasks: Array<Promise<unknown>> = [];

  const mem0ApiKey = process.env.MEM0_API_KEY;
  if (mem0ApiKey) {
    tasks.push(
      (async () => {
        try {
          const mem0 = new MemoryClient({ apiKey: mem0ApiKey });
          await mem0.add(messages, { userId });
        } catch (err) {
          console.error("[Mem0 Add]", err);
        }
      })()
    );
  }

  if (process.env.DATABASE_URL) {
    tasks.push(
      (async () => {
        try {
          const summaryContent = messages
            .map((m) => `${m.role === "user" ? "User" : "Vision"}: ${m.content.trim()}`)
            .join(" | ")
            .slice(0, 2000);

          if (!summaryContent.trim()) return;

          const { vector, source } = await generate768Embedding(summaryContent);
          const vectorLiteral = toPgVectorLiteral(vector);
          const metadata = {
            embeddingSource: source,
            turns: messages.length,
            savedAt: new Date().toISOString(),
          };

          const sql = getDb();
          await sql`
            INSERT INTO memory_vectors (user_id, content, embedding, metadata)
            VALUES (${userId}, ${summaryContent}, ${vectorLiteral}::vector, ${JSON.stringify(metadata)}::jsonb)
          `;
        } catch (err) {
          console.error("[Neon Memory Vectors Add]", err);
        }
      })()
    );
  }

  await Promise.all(tasks);
}
