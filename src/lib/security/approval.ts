import crypto from "node:crypto";

const BLOCKED_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "169.254.169.254"]);

export function getApprovalSecret(): string {
  const secret = process.env.TOOL_APPROVAL_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("TOOL_APPROVAL_SECRET must be set to at least 32 characters");
  }
  return secret;
}

export function signApprovalPayload(payload: {
  approvalId: string;
  toolName: string;
  args: unknown;
}): string {
  const hmac = crypto.createHmac("sha256", getApprovalSecret());
  hmac.update(JSON.stringify(payload));
  return hmac.digest("hex");
}

export function verifyApprovalPayload(
  payload: { approvalId: string; toolName: string; args: unknown },
  signature: string
): boolean {
  const expected = signApprovalPayload(payload);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function validateMcpUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);

  if (parsed.protocol !== "https:") {
    throw new Error(`Blocked non-HTTPS MCP endpoint: ${parsed.protocol}`);
  }
  if (
    BLOCKED_HOSTS.has(parsed.hostname.toLowerCase()) ||
    parsed.hostname.startsWith("10.") ||
    parsed.hostname.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(parsed.hostname)
  ) {
    throw new Error(`Blocked private/loopback MCP host: ${parsed.hostname}`);
  }

  return parsed;
}

/**
 * SSRF-guarded fetch with 10s timeout for user-supplied Streamable HTTP MCP servers.
 * Blocks loopback/metadata IPs, non-HTTPS URLs, and cross-origin redirects.
 */
export const guardedFetch: typeof fetch = async (input, init) => {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  validateMcpUrl(rawUrl);

  return fetch(input, {
    ...init,
    redirect: "error",
    signal: init?.signal ?? AbortSignal.timeout(10_000),
  });
};
