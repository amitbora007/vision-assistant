import crypto from "node:crypto";
import { createMCPClient } from "@ai-sdk/mcp";
import { getDb } from "@/lib/db";
import { guardedFetch } from "@/lib/security/approval";

export interface RegisteredMcpServer {
  id: string;
  name: string;
  url: string;
  auth_type: string;
  auth_headers_enc: string | null;
  tool_fingerprint: string | null;
  enabled: boolean;
}

export interface McpServerLoadStatus {
  id: string;
  name: string;
  url: string;
  status: "connected" | "auth_error" | "drift_blocked" | "error";
  toolCount: number;
  toolNames: string[];
  error?: string;
}

function getEncryptionKey(): Buffer | null {
  const secret = process.env.TOOL_APPROVAL_SECRET;
  if (!secret || secret.length < 16) return null;
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptMcpHeaders(headers: Record<string, string>): string | null {
  const key = getEncryptionKey();
  if (!key) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = JSON.stringify(headers);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptMcpHeaders(payload: string | null | undefined): Record<string, string> {
  if (!payload) return {};
  const key = getEncryptionKey();
  if (!key) return {};
  try {
    const [ivHex, tagHex, dataHex] = payload.split(":");
    if (!ivHex || !tagHex || !dataHex) return {};
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]).toString("utf8");
    const parsed = JSON.parse(decrypted);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function resolveMcpEnvHeaders(server: Pick<RegisteredMcpServer, "name" | "url">): Record<string, string> {
  const normalized = server.name.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  const serverSpecificToken = process.env[`MCP_${normalized}_TOKEN`];
  if (serverSpecificToken?.trim()) {
    return { Authorization: `Bearer ${serverSpecificToken.trim()}` };
  }

  const isGithub =
    normalized === "GITHUB" || server.url.toLowerCase().includes("api.githubcopilot.com");
  if (isGithub) {
    const ghToken = process.env.GITHUB_PERSONAL_ACCESS_TOKEN ?? process.env.GITHUB_TOKEN;
    if (ghToken?.trim()) {
      return { Authorization: `Bearer ${ghToken.trim()}` };
    }
  }

  return {};
}

export async function ensureMcpColumns() {
  if (!process.env.DATABASE_URL) return;
  const sql = getDb();
  await sql`
    ALTER TABLE mcp_servers
    ADD COLUMN IF NOT EXISTS auth_headers_enc TEXT
  `;
}

export function fingerprintTools(tools: Record<string, unknown>): string {
  const keys = Object.keys(tools).sort();
  return crypto.createHash("sha256").update(JSON.stringify(keys)).digest("hex");
}

export async function loadDynamicMcpTools(userId = "default-user") {
  if (!process.env.DATABASE_URL) {
    return {
      tools: {} as Record<string, unknown>,
      clients: [] as Array<{ close: () => Promise<void> }>,
      serverStatuses: [] as McpServerLoadStatus[],
    };
  }

  let servers: RegisteredMcpServer[] = [];
  let sql: ReturnType<typeof getDb>;
  try {
    sql = getDb();
    await ensureMcpColumns();
    servers = (await sql`
      SELECT id, name, url, auth_type, auth_headers_enc, tool_fingerprint, enabled
      FROM mcp_servers
      WHERE user_id = ${userId} AND enabled = TRUE
    `) as RegisteredMcpServer[];
  } catch (err) {
    console.warn("[MCP Registry] Database unreachable, skipping dynamic MCP server tools:", err);
    return {
      tools: {} as Record<string, unknown>,
      clients: [] as Array<{ close: () => Promise<void> }>,
      serverStatuses: [] as McpServerLoadStatus[],
    };
  }

  const mergedTools: Record<string, unknown> = {};
  const clients: Array<{ close: () => Promise<void> }> = [];
  const serverStatuses: McpServerLoadStatus[] = [];

  await Promise.all(
    servers.map(async (srv) => {
      try {
        const storedHeaders = decryptMcpHeaders(srv.auth_headers_enc);
        const envHeaders = resolveMcpEnvHeaders(srv);
        const headers = { ...envHeaders, ...storedHeaders };

        const client = await createMCPClient({
          transport: {
            type: "http",
            url: srv.url,
            ...(Object.keys(headers).length > 0 ? { headers } : {}),
            fetch: guardedFetch,
          },
        });
        const srvTools = await client.tools();
        const toolNames = Object.keys(srvTools).sort();
        const fp = fingerprintTools(srvTools);

        if (srv.tool_fingerprint && srv.tool_fingerprint !== fp) {
          console.warn(`[MCP Security] Tool drift detected on ${srv.name}; skipping.`);
          await client.close();
          serverStatuses.push({
            id: srv.id,
            name: srv.name,
            url: srv.url,
            status: "drift_blocked",
            toolCount: 0,
            toolNames: [],
            error: "Tool fingerprint mismatch detected. Reset trust in Tool Matrix to reload.",
          });
          return;
        }

        if (!srv.tool_fingerprint) {
          await sql`UPDATE mcp_servers SET tool_fingerprint = ${fp} WHERE id = ${srv.id}`;
        }

        Object.assign(mergedTools, srvTools);
        clients.push(client);
        serverStatuses.push({
          id: srv.id,
          name: srv.name,
          url: srv.url,
          status: "connected",
          toolCount: toolNames.length,
          toolNames,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : undefined;
        const isAuthError = statusCode === 401 || statusCode === 403 || /401|403|authorization/i.test(message);

        console.error(`[MCP] Failed to connect ${srv.name}:`, err);
        serverStatuses.push({
          id: srv.id,
          name: srv.name,
          url: srv.url,
          status: isAuthError ? "auth_error" : "error",
          toolCount: 0,
          toolNames: [],
          error: isAuthError
            ? "HTTP 401/403: Missing or invalid Authorization Bearer token."
            : message,
        });
      }
    })
  );

  return { tools: mergedTools, clients, serverStatuses };
}
