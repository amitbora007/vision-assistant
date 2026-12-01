import type { UIMessage } from "ai";

export type AICoreState =
  | "IDLE"
  | "LISTENING"
  | "THINKING"
  | "PLANNING"
  | "EXECUTING"
  | "SUCCESS"
  | "WARNING"
  | "ERROR";

export type PipelineStage =
  | "PERCEIVE"
  | "UNDERSTAND"
  | "PLAN"
  | "SELECT_TOOL"
  | "EXECUTE"
  | "VERIFY"
  | "RESPOND";

export interface ToolOperation {
  id: string;
  toolName: string;
  displayName: string;
  status: "pending" | "approval-requested" | "running" | "completed" | "failed" | "vetoed";
  args: Record<string, unknown>;
  output?: unknown;
  approvalId?: string;
  startTime: number;
  durationMs?: number;
  description?: string;
}

export interface ActivityEvent {
  id: string;
  time: string;
  category: "user" | "model" | "tool" | "voice" | "system";
  title: string;
  details?: string;
  status?: "info" | "success" | "warning" | "error";
}

/**
 * Friendly display labels and descriptions for real system tools
 */
export const TOOL_METADATA: Record<string, { displayName: string; description: string; icon: string }> = {
  getStockResearch: {
    displayName: "Market Intelligence",
    description: "Querying technical candles, SMA-20, and RSI-14 indicators",
    icon: "TrendingUp",
  },
  testDatabaseConnection: {
    displayName: "Neon DB Connectivity",
    description: "Testing round-trip latency & schema table integrity",
    icon: "Database",
  },
  getYouTubeChannelOverview: {
    displayName: "YouTube Telemetry",
    description: "Fetching channel statistics and 28-day analytics report",
    icon: "Radio",
  },
  listCalendarEvents: {
    displayName: "Calendar 7-Day Orbit",
    description: "Reading upcoming schedule from Google Calendar",
    icon: "Calendar",
  },
  listPendingCommentDrafts: {
    displayName: "Comment Draft Audit",
    description: "Scanning Neon for pending YouTube replies",
    icon: "MessageSquare",
  },
  saveCommentDraft: {
    displayName: "Save Comment Draft",
    description: "Persisting drafted reply into Neon PostgreSQL",
    icon: "ShieldCheck",
  },
  publishYouTubeComment: {
    displayName: "Publish Live Comment",
    description: "Inserting live comment reply to YouTube API",
    icon: "Send",
  },
  createCalendarEvent: {
    displayName: "Create Calendar Event",
    description: "Writing new Google Calendar event with Meet link",
    icon: "CalendarPlus",
  },
  registerMcpServer: {
    displayName: "Register MCP Server",
    description: "Registering dynamic Streamable HTTP MCP server",
    icon: "Cpu",
  },
  updateUserProfile: {
    displayName: "Update User Profile",
    description: "Persisting profile attributes & preferences in Neon",
    icon: "User",
  },
};

/**
 * Derives current AI Core state from real application variables
 */
export function deriveAICoreState({
  chatStatus,
  hasActiveToolApproval,
  isToolRunning,
  voiceMode,
  isSpeaking,
  hasError,
}: {
  chatStatus: "streaming" | "submitted" | "ready" | "error";
  hasActiveToolApproval: boolean;
  isToolRunning: boolean;
  voiceMode: "standby" | "active" | "off";
  isSpeaking: boolean;
  hasError: boolean;
}): AICoreState {
  if (hasError) return "ERROR";
  if (hasActiveToolApproval) return "WARNING";
  if (isToolRunning) return "EXECUTING";
  if (isSpeaking) return "SUCCESS";
  if (voiceMode === "active") return "LISTENING";
  if (chatStatus === "submitted") return "PLANNING";
  if (chatStatus === "streaming") return "THINKING";
  return "IDLE";
}

/**
 * Extracts all real tool operations from messages
 */
export function extractToolOperations(messages: UIMessage[]): ToolOperation[] {
  const operations: ToolOperation[] = [];

  for (const msg of messages) {
    if (!msg.parts) continue;

    for (let i = 0; i < msg.parts.length; i++) {
      const part = msg.parts[i];
      if (!part || typeof part !== "object") continue;

      if ("type" in part && typeof part.type === "string" && part.type.startsWith("tool-")) {
        const toolName = part.type.replace("tool-", "");
        const meta = TOOL_METADATA[toolName] || {
          displayName: toolName,
          description: `Executing dynamic tool ${toolName}`,
          icon: "Cpu",
        };

        const partState = "state" in part ? String(part.state) : "running";
        let status: ToolOperation["status"] = "running";
        let approvalId: string | undefined;

        if (partState === "approval-requested") {
          status = "approval-requested";
          if ("approval" in part && part.approval && typeof part.approval === "object" && "id" in part.approval) {
            approvalId = String(part.approval.id);
          }
        } else if (partState === "output-available" || partState === "result") {
          status = "completed";
        } else if (partState === "error") {
          status = "failed";
        }

        const args = "input" in part && part.input && typeof part.input === "object" ? (part.input as Record<string, unknown>) : {};
        const output = "output" in part ? part.output : undefined;

        operations.push({
          id: `${msg.id}-tool-${i}-${toolName}`,
          toolName,
          displayName: meta.displayName,
          description: meta.description,
          status,
          args,
          output,
          approvalId,
          startTime: ("createdAt" in msg && msg.createdAt instanceof Date)
            ? msg.createdAt.getTime()
            : ("createdAt" in msg && typeof msg.createdAt === "string")
            ? new Date(msg.createdAt).getTime()
            : Date.now(),
        });
      }
    }
  }

  return operations;
}

/**
 * Formats a local timestamp (HH:mm:ss)
 */
export function formatLocalTime(date = new Date()): string {
  return date.toTimeString().split(" ")[0] || date.toLocaleTimeString();
}
