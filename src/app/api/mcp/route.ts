import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { validateMcpUrl } from "@/lib/security/approval";
import {
  decryptMcpHeaders,
  encryptMcpHeaders,
  ensureMcpColumns,
  loadDynamicMcpTools,
  resolveMcpEnvHeaders,
  type RegisteredMcpServer,
} from "@/lib/mcp/registry";

const createMcpSchema = z.object({
  name: z.string().min(2).max(64),
  url: z.string().url(),
  bearerToken: z.string().max(1000).optional(),
});

const patchMcpSchema = z.object({
  id: z.string().uuid(),
  bearerToken: z.string().max(1000).optional(),
  clearAuth: z.boolean().optional(),
  enabled: z.boolean().optional(),
  resetFingerprint: z.boolean().optional(),
});

export async function GET() {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ servers: [] });
  }

  try {
    const sql = getDb();
    await ensureMcpColumns();
    const [rows, live] = await Promise.all([
      sql`
        SELECT id, name, url, auth_type, auth_headers_enc, tool_fingerprint, enabled, created_at
        FROM mcp_servers
        WHERE user_id = 'default-user'
        ORDER BY created_at DESC
      `,
      loadDynamicMcpTools(),
    ]);

    const statusMap = new Map(live.serverStatuses.map((s) => [s.id, s]));
    await Promise.all(live.clients.map((c) => c.close().catch(() => null)));

    const servers = (rows as Array<RegisteredMcpServer & { created_at: string }>).map((srv) => {
      const hasStoredAuth = Object.keys(decryptMcpHeaders(srv.auth_headers_enc)).length > 0;
      const hasEnvAuth = Object.keys(resolveMcpEnvHeaders(srv)).length > 0;
      const liveStatus = statusMap.get(srv.id);

      return {
        id: srv.id,
        name: srv.name,
        url: srv.url,
        authType: srv.auth_type,
        hasAuth: hasStoredAuth || hasEnvAuth,
        authSource: hasStoredAuth ? "encrypted-db" : hasEnvAuth ? "env" : "none",
        enabled: srv.enabled,
        hasFingerprint: Boolean(srv.tool_fingerprint),
        liveStatus: liveStatus ?? null,
        createdAt: srv.created_at,
      };
    });

    return NextResponse.json({ servers });
  } catch (err) {
    console.error("[MCP API GET]", err);
    return NextResponse.json({ servers: [], error: "Failed to load MCP servers" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not configured" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const parsed = createMcpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid MCP server payload" }, { status: 400 });
    }

    const { name, url, bearerToken } = parsed.data;
    validateMcpUrl(url);

    const token = bearerToken?.trim();
    const authHeadersEnc = token ? encryptMcpHeaders({ Authorization: `Bearer ${token}` }) : null;
    if (token && !authHeadersEnc) {
      return NextResponse.json(
        { error: "TOOL_APPROVAL_SECRET must be set to encrypt MCP tokens." },
        { status: 500 }
      );
    }

    const sql = getDb();
    await ensureMcpColumns();
    const rows = await sql`
      INSERT INTO mcp_servers (user_id, name, url, auth_type, auth_headers_enc)
      VALUES (
        'default-user',
        ${name.trim()},
        ${url.trim()},
        ${token ? "bearer" : "none"},
        ${authHeadersEnc}
      )
      RETURNING id, name, url, auth_type, enabled
    `;

    return NextResponse.json({ saved: true, server: rows[0] });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to register MCP server";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not configured" }, { status: 500 });
  }

  try {
    const body = await req.json();
    const parsed = patchMcpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid MCP update payload" }, { status: 400 });
    }

    const { id, bearerToken, clearAuth, enabled, resetFingerprint } = parsed.data;
    const sql = getDb();
    await ensureMcpColumns();

    if (bearerToken !== undefined && bearerToken.trim()) {
      const enc = encryptMcpHeaders({ Authorization: `Bearer ${bearerToken.trim()}` });
      if (!enc) {
        return NextResponse.json(
          { error: "TOOL_APPROVAL_SECRET must be set to encrypt MCP tokens." },
          { status: 500 }
        );
      }
      await sql`
        UPDATE mcp_servers
        SET auth_type = 'bearer', auth_headers_enc = ${enc}
        WHERE id = ${id}::uuid AND user_id = 'default-user'
      `;
    } else if (clearAuth) {
      await sql`
        UPDATE mcp_servers
        SET auth_type = 'none', auth_headers_enc = NULL
        WHERE id = ${id}::uuid AND user_id = 'default-user'
      `;
    }

    if (enabled !== undefined) {
      await sql`
        UPDATE mcp_servers
        SET enabled = ${enabled}
        WHERE id = ${id}::uuid AND user_id = 'default-user'
      `;
    }

    if (resetFingerprint) {
      await sql`
        UPDATE mcp_servers
        SET tool_fingerprint = NULL
        WHERE id = ${id}::uuid AND user_id = 'default-user'
      `;
    }

    return NextResponse.json({ updated: true });
  } catch (err) {
    console.error("[MCP API PATCH]", err);
    return NextResponse.json({ error: "Failed to update MCP server" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: "DATABASE_URL not configured" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id query parameter" }, { status: 400 });
  }

  try {
    const sql = getDb();
    await sql`
      DELETE FROM mcp_servers
      WHERE id = ${id}::uuid AND user_id = 'default-user'
    `;
    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("[MCP API DELETE]", err);
    return NextResponse.json({ error: "Failed to delete MCP server" }, { status: 500 });
  }
}
