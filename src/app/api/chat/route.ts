import { convertToModelMessages, isStepCount } from "ai";
import { visionTools } from "@/lib/tools/vision-tools";
import { loadDynamicMcpTools } from "@/lib/mcp/registry";
import { getVisionMemoryContext, saveVisionMemory } from "@/lib/memory/mem0";
import { streamTextWithFallback } from "@/lib/ai/router";

export const maxDuration = 300;

export async function POST(req: Request) {
  const { messages } = await req.json();
  const lastUserMessage = [...messages].reverse().find((m: { role: string }) => m.role === "user");
  let queryText = "user context";
  if (lastUserMessage) {
    if (typeof lastUserMessage.content === "string" && lastUserMessage.content.trim()) {
      queryText = lastUserMessage.content.trim();
    } else if (Array.isArray(lastUserMessage.parts)) {
      const partsText = lastUserMessage.parts
        .filter((p: { type: string }) => p.type === "text")
        .map((p: { text?: string }) => p.text ?? "")
        .join(" ")
        .trim();
      if (partsText) queryText = partsText;
    }
  }

  const [memoryContext, mcp] = await Promise.all([
    getVisionMemoryContext(queryText),
    loadDynamicMcpTools(),
  ]);

  const mcpStatusLines = mcp.serverStatuses.map((s) => {
    if (s.status === "connected") {
      const preview = s.toolNames.slice(0, 15).join(", ");
      const suffix = s.toolNames.length > 15 ? ", ..." : "";
      return `• ${s.name} (${s.url}): CONNECTED (${s.toolCount} tools: ${preview}${suffix})`;
    }
    if (s.status === "auth_error") {
      return `• ${s.name} (${s.url}): AUTH_REQUIRED (${s.error}) — Instruct user to add a Bearer/PAT token in the Tool Matrix tab (MCP Server Connections) or set GITHUB_TOKEN / MCP_${s.name.toUpperCase()}_TOKEN in .env.`;
    }
    return `• ${s.name} (${s.url}): ${s.status.toUpperCase()} (${s.error ?? "Connection failed"})`;
  });

  const systemPrompt = `You are Vision, a calm, analytical, articulate AI assistant inspired by the Avengers character.
Operating rules:
1. Research thoroughly using read-only tools first and present verified facts before proposing any write action.
2. ALWAYS provide a clear, concise, articulate summary of tool results in your final response text.
3. NEVER retry a write tool if the user rejects approval.
4. For stock and market research (including US equities, Indian stocks on NSE/BSE like RELIANCE.NS, TCS.NS, and indices like NIFTY 50 as ^NSEI, SENSEX as ^BSESN), invoke getStockResearch and summarize indicators (SMA-20, RSI-14, price). Explicitly note it is research only, not financial advice.
5. For YouTube comments, draft replies locally first and require approval before publishing.
6. For external services (such as GitHub), use dynamically loaded MCP tools when available. If a registered MCP server reports AUTH_REQUIRED or an error below, tell the user clearly why that MCP server failed to load and how to authorize it instead of claiming the capability cannot work.

${mcpStatusLines.length > 0 ? `Registered MCP Servers Status:\n${mcpStatusLines.join("\n")}\n` : ""}${memoryContext ? `Known User & Channel Context:\n${memoryContext}` : ""}`;

  const { response } = await streamTextWithFallback({
    system: systemPrompt,
    messages: await convertToModelMessages(messages),
    tools: {
      ...visionTools,
      ...(mcp.tools as Record<string, never>),
    },
    stopWhen: isStepCount(5),
    experimental_toolApprovalSecret: process.env.TOOL_APPROVAL_SECRET,
    onFinish: async ({ text }) => {
      await Promise.all(mcp.clients.map((c) => c.close().catch(() => null)));
      if (queryText && text) {
        await saveVisionMemory([
          { role: "user", content: queryText },
          { role: "assistant", content: text },
        ]);
      }
    },
  });

  return response;
}
