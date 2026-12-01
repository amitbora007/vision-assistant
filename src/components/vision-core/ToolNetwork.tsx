"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp,
  Database,
  Radio,
  Calendar,
  MessageSquare,
  ShieldCheck,
  Send,
  CalendarPlus,
  Cpu,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  KeyRound,
  Plus,
  Trash2,
  RefreshCw,
  Plug,
} from "lucide-react";

interface ToolNodeInfo {
  id: string;
  name: string;
  category: "Market" | "Database" | "Google" | "HITL" | "MCP";
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  isMutating?: boolean;
}

const SYSTEM_TOOLS: ToolNodeInfo[] = [
  {
    id: "getStockResearch",
    name: "Market Intel",
    category: "Market",
    description: "Global & Indian (NSE/BSE) stock candles, SMA-20, RSI-14",
    icon: TrendingUp,
  },
  {
    id: "testDatabaseConnection",
    name: "Neon DB",
    category: "Database",
    description: "Live PostgreSQL connection latency & schema audit",
    icon: Database,
  },
  {
    id: "getYouTubeChannelOverview",
    name: "YouTube Stats",
    category: "Google",
    description: "Channel views, watch time, and 28-day analytics report",
    icon: Radio,
  },
  {
    id: "listCalendarEvents",
    name: "Calendar Orbit",
    category: "Google",
    description: "Primary Google Calendar upcoming 7-day schedule",
    icon: Calendar,
  },
  {
    id: "listPendingCommentDrafts",
    name: "Comment Drafts",
    category: "Database",
    description: "Audit AI-drafted replies awaiting human approval in Neon",
    icon: MessageSquare,
  },
  {
    id: "saveCommentDraft",
    name: "Save Draft",
    category: "HITL",
    description: "Persist drafted response behind HMAC approval gate",
    icon: ShieldCheck,
    isMutating: true,
  },
  {
    id: "publishYouTubeComment",
    name: "Publish Reply",
    category: "HITL",
    description: "Publish live comment reply to YouTube API (Gated)",
    icon: Send,
    isMutating: true,
  },
  {
    id: "createCalendarEvent",
    name: "Create Event",
    category: "HITL",
    description: "Insert event with Google Meet videoconference (Gated)",
    icon: CalendarPlus,
    isMutating: true,
  },
  {
    id: "registerMcpServer",
    name: "Dynamic MCP",
    category: "MCP",
    description: "Connect Streamable HTTP MCP server via SSRF-safe link",
    icon: Cpu,
    isMutating: true,
  },
];

interface ToolNetworkProps {
  activeToolName?: string | null;
  onSelectToolExample?: (prompt: string) => void;
  className?: string;
}

interface McpServerItem {
  id: string;
  name: string;
  url: string;
  authType: string;
  hasAuth: boolean;
  authSource: "encrypted-db" | "env" | "none";
  enabled: boolean;
  hasFingerprint: boolean;
  liveStatus: {
    status: "connected" | "auth_error" | "drift_blocked" | "error";
    toolCount: number;
    toolNames: string[];
    error?: string;
  } | null;
}

export function ToolNetwork({
  activeToolName,
  onSelectToolExample,
  className = "",
}: ToolNetworkProps) {
  const [mcpServers, setMcpServers] = useState<McpServerItem[]>([]);
  const [loadingMcp, setLoadingMcp] = useState(false);
  const [mcpError, setMcpError] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newToken, setNewToken] = useState("");
  const [savingNew, setSavingNew] = useState(false);
  const [tokenEditingId, setTokenEditingId] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadMcpServers = async () => {
    setLoadingMcp(true);
    setMcpError(null);
    try {
      const res = await fetch("/api/mcp");
      const data = await res.json();
      if (!res.ok) {
        setMcpError(data.error ?? "Failed to load MCP servers");
      } else if (Array.isArray(data.servers)) {
        setMcpServers(data.servers);
      }
    } catch {
      setMcpError("Failed to query /api/mcp");
    } finally {
      setLoadingMcp(false);
    }
  };

  useEffect(() => {
    loadMcpServers();
  }, []);

  const handleAddServer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newUrl.trim()) return;
    setSavingNew(true);
    setMcpError(null);
    try {
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          url: newUrl.trim(),
          bearerToken: newToken.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMcpError(data.error ?? "Failed to add MCP server");
      } else {
        setNewName("");
        setNewUrl("");
        setNewToken("");
        await loadMcpServers();
      }
    } finally {
      setSavingNew(false);
    }
  };

  const handlePatchServer = async (payload: {
    id: string;
    bearerToken?: string;
    enabled?: boolean;
    resetFingerprint?: boolean;
  }) => {
    setUpdatingId(payload.id);
    setMcpError(null);
    try {
      const res = await fetch("/api/mcp", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setMcpError(data.error ?? "Failed to update MCP server");
      } else {
        setTokenEditingId(null);
        setTokenInput("");
        await loadMcpServers();
      }
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteServer = async (id: string) => {
    setUpdatingId(id);
    try {
      await fetch(`/api/mcp?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      await loadMcpServers();
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="core-glass rounded-xl p-4 border border-slate-800 shadow-xl">
      {/* Network Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-rose-500" />
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
            Neural Tool Matrix
          </h3>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {SYSTEM_TOOLS.length} Built-in Tools
          </span>
          <span>·</span>
          <span className="text-amber-400">HMAC-256 Gated</span>
        </div>
      </div>

      {/* Tool Grid Nodes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {SYSTEM_TOOLS.map((tool) => {
          const isActive = activeToolName === tool.id;
          const Icon = tool.icon;

          return (
            <div
              key={tool.id}
              onClick={() => {
                if (!onSelectToolExample) return;
                if (tool.id === "getStockResearch") onSelectToolExample("Run technical research on Reliance stock on NSE");
                else if (tool.id === "testDatabaseConnection") onSelectToolExample("Test live Neon database connection and table integrity");
                else if (tool.id === "getYouTubeChannelOverview") onSelectToolExample("Give me an analytical overview of my YouTube channel stats");
                else if (tool.id === "listCalendarEvents") onSelectToolExample("What appointments are listed on my Google Calendar for the upcoming week?");
                else if (tool.id === "listPendingCommentDrafts") onSelectToolExample("List all pending YouTube comment replies awaiting approval in Neon");
              }}
              className={`group relative flex flex-col p-3 rounded-xl border cursor-pointer transition-all duration-300 ${
                isActive
                  ? tool.isMutating
                    ? "border-amber-500 bg-amber-950/40 shadow-[0_0_20px_rgba(245,158,11,0.35)] scale-[1.02]"
                    : "border-rose-500 bg-rose-950/40 shadow-[0_0_20px_rgba(225,29,72,0.35)] scale-[1.02]"
                  : "border-slate-800/80 bg-slate-900/40 hover:border-slate-700 hover:bg-slate-800/50"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border transition-colors ${
                      isActive
                        ? tool.isMutating
                          ? "border-amber-500 bg-amber-500/20 text-amber-300"
                          : "border-rose-500 bg-rose-500/20 text-rose-300 animate-pulse"
                        : "border-slate-700/60 bg-slate-800/60 text-slate-400 group-hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-200 group-hover:text-rose-300 transition-colors">
                    {tool.name}
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {tool.isMutating && (
                    <span className="rounded border border-amber-500/30 bg-amber-950/50 px-1 py-0.2 text-[8px] font-mono uppercase text-amber-400">
                      Gated
                    </span>
                  )}
                  {isActive ? (
                    <Loader2 className="h-3 w-3 text-rose-400 animate-spin" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500/70" />
                  )}
                </div>
              </div>

              <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">
                {tool.description}
              </p>

              {/* Data Flow Ray Accent */}
              {isActive && (
                <div className="absolute inset-x-0 bottom-0 h-0.5 rounded-b-xl bg-gradient-to-r from-rose-500 via-amber-400 to-rose-500 animate-pulse" />
              )}
            </div>
          );
        })}
      </div>
      </div>

      {/* DYNAMIC MCP SERVER CONNECTIONS & ENCRYPTED TOKEN MANAGER */}
      <div className="core-glass rounded-xl p-4 border border-slate-800 shadow-xl space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2">
            <Plug className="h-4 w-4 text-amber-400" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
              MCP Server Connections (Streamable HTTP)
            </h3>
          </div>
          <button
            type="button"
            onClick={loadMcpServers}
            disabled={loadingMcp}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/70 px-2.5 py-1 text-[10px] font-mono text-slate-300 hover:border-amber-500/50 transition-colors"
          >
            <RefreshCw className={`h-3 w-3 ${loadingMcp ? "animate-spin" : ""}`} />
            <span>Probe Servers</span>
          </button>
        </div>

        {mcpError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-[11px] font-mono text-rose-300">
            {mcpError}
          </div>
        )}

        {/* Registered Servers List */}
        <div className="space-y-2">
          {mcpServers.length === 0 ? (
            <p className="text-[11px] font-mono text-slate-500">
              No dynamic MCP servers registered yet. Add one below (e.g., GitHub MCP at `https://api.githubcopilot.com/mcp/`).
            </p>
          ) : (
            mcpServers.map((srv) => {
              const status = srv.liveStatus?.status;
              const isConnected = status === "connected";
              const isAuthErr = status === "auth_error";
              const isBusy = updatingId === srv.id;

              return (
                <div
                  key={srv.id}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 space-y-2 text-xs font-mono"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-100">{srv.name}</span>
                        {isConnected ? (
                          <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-950/40 px-2 py-0.5 text-[10px] text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" />
                            Connected · {srv.liveStatus?.toolCount ?? 0} tools
                          </span>
                        ) : isAuthErr ? (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-950/40 px-2 py-0.5 text-[10px] text-amber-300">
                            <ShieldAlert className="h-3 w-3" />
                            401 Auth Token Required
                          </span>
                        ) : status ? (
                          <span className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/40 px-2 py-0.5 text-[10px] text-rose-300">
                            {status.toUpperCase()}
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-500">
                            {srv.enabled ? "Idle" : "Disabled"}
                          </span>
                        )}

                        {srv.hasAuth && (
                          <span className="text-[9px] text-cyan-400 border border-cyan-500/30 bg-cyan-950/30 px-1.5 py-0.5 rounded">
                            Token: {srv.authSource}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400 truncate mt-0.5">{srv.url}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTokenEditingId(tokenEditingId === srv.id ? null : srv.id);
                          setTokenInput("");
                        }}
                        disabled={isBusy}
                        className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-950/30 px-2 py-1 text-[10px] text-amber-300 hover:bg-amber-900/40 transition-colors"
                      >
                        <KeyRound className="h-3 w-3" />
                        <span>{srv.hasAuth ? "Update Token" : "Set Bearer Token"}</span>
                      </button>

                      {srv.hasFingerprint && (
                        <button
                          type="button"
                          onClick={() => handlePatchServer({ id: srv.id, resetFingerprint: true })}
                          disabled={isBusy}
                          className="rounded border border-slate-700 bg-slate-900/70 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-500/50"
                          title="Clear cached tool fingerprint so updated server tools can load"
                        >
                          Trust Tools
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteServer(srv.id)}
                        disabled={isBusy}
                        className="rounded border border-slate-800 bg-slate-900/70 p-1 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                        title="Remove MCP server"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {srv.liveStatus?.error && (
                    <p className="text-[10px] text-amber-300/90 bg-amber-950/20 border border-amber-500/20 rounded px-2 py-1">
                      {srv.liveStatus.error}
                    </p>
                  )}

                  {isConnected && srv.liveStatus && srv.liveStatus.toolNames.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {srv.liveStatus.toolNames.slice(0, 12).map((t) => (
                        <span
                          key={t}
                          className="rounded bg-slate-900 border border-slate-800 px-1.5 py-0.5 text-[9px] text-cyan-300"
                        >
                          {t}
                        </span>
                      ))}
                      {srv.liveStatus.toolNames.length > 12 && (
                        <span className="text-[9px] text-slate-500 px-1 py-0.5">
                          +{srv.liveStatus.toolNames.length - 12} more
                        </span>
                      )}
                    </div>
                  )}

                  {tokenEditingId === srv.id && (
                    <div className="flex items-center gap-2 pt-1.5 border-t border-slate-800/80">
                      <input
                        type="password"
                        value={tokenInput}
                        onChange={(e) => setTokenInput(e.target.value)}
                        placeholder="Paste Bearer / Personal Access Token (stored AES-256 encrypted)"
                        className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-100 focus:border-amber-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handlePatchServer({ id: srv.id, bearerToken: tokenInput })
                        }
                        disabled={isBusy || !tokenInput.trim()}
                        className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-amber-500 disabled:opacity-40"
                      >
                        {isBusy ? "Saving..." : "Save & Connect"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Add New MCP Server Form */}
        <form
          onSubmit={handleAddServer}
          className="rounded-xl border border-slate-800/80 bg-slate-900/40 p-3 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-mono"
        >
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Name (e.g. github)"
            className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-[11px] text-slate-100 focus:border-amber-500/60 focus:outline-none"
          />
          <input
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://api.githubcopilot.com/mcp/"
            className="sm:col-span-2 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-[11px] text-slate-100 focus:border-amber-500/60 focus:outline-none"
          />
          <div className="flex gap-1.5">
            <input
              type="password"
              value={newToken}
              onChange={(e) => setNewToken(e.target.value)}
              placeholder="Bearer token (opt.)"
              className="w-full rounded-lg border border-slate-800 bg-slate-950/80 px-2 py-1.5 text-[11px] text-slate-100 focus:border-amber-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={savingNew || !newName.trim() || !newUrl.trim()}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/50 bg-amber-950/40 px-2.5 py-1.5 text-[11px] text-amber-200 hover:bg-amber-900/50 disabled:opacity-40 shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{savingNew ? "..." : "Add"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
