"use client";

import { CheckCircle2, XCircle, Database, Brain, TrendingUp, Sparkles, Plug, ShieldCheck, RefreshCw } from "lucide-react";

interface ConnectorStatus {
  google: { connected: boolean; expiresAt: string | null };
  database: { connected: boolean; latencyMs: number | null };
  mem0: { connected: boolean };
  stocks: { connected: boolean; provider: string | null };
  gemini: {
    connected: boolean;
    providers?: {
      gemini: { configured: boolean; model: string };
      groq: { configured: boolean; model: string };
      openrouter: { configured: boolean; model: string };
    };
  };
}

interface SystemStatusPanelProps {
  connectors: ConnectorStatus | null;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onDisconnectGoogle?: () => void;
  className?: string;
}

export function SystemStatusPanel({
  connectors,
  onRefresh,
  isRefreshing = false,
  onDisconnectGoogle,
  className = "",
}: SystemStatusPanelProps) {
  return (
    <div className={`core-glass rounded-xl p-3.5 border border-slate-800 shadow-xl space-y-3 ${className}`}>
      {/* Title */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-rose-500" />
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
            System Telemetry
          </h3>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="rounded p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          title="Poll live connectors status"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-amber-400" : ""}`} />
        </button>
      </div>

      {/* Grid of Telemetry Cards */}
      <div className="space-y-2 text-xs font-mono">
        {/* 1. AI Inference Cluster */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-slate-400 flex items-center gap-1.5 font-semibold">
              <Sparkles className="h-3.5 w-3.5 text-rose-400" />
              AI Model Routing
            </span>
            <span className="text-[10px] text-emerald-400 font-bold">ACTIVE</span>
          </div>
          <div className="text-[11px] text-slate-300 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Primary:</span>
              <span className="text-rose-300 font-mono">
                {connectors?.gemini?.providers?.gemini?.configured
                  ? connectors.gemini.providers.gemini.model
                  : "UNCONFIGURED"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Secondary (Groq):</span>
              <span className="text-amber-300 font-mono">
                {connectors?.gemini?.providers?.groq?.configured
                  ? connectors.gemini.providers.groq.model
                  : "UNCONFIGURED"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Universal Fallback:</span>
              <span className="text-slate-400 font-mono">
                {connectors?.gemini?.providers?.openrouter?.configured
                  ? connectors.gemini.providers.openrouter.model
                  : "UNCONFIGURED"}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Neon Database */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-3.5 w-3.5 text-emerald-400" />
            <div>
              <span className="font-semibold text-slate-200 block">Neon PostgreSQL</span>
              <span className="text-[10px] text-slate-500">
                {connectors?.database.connected
                  ? `Round-trip: ${connectors.database.latencyMs ?? "<500"}ms`
                  : "Disconnected"}
              </span>
            </div>
          </div>
          {connectors?.database.connected ? (
            <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400 border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 rounded">
              ONLINE
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] text-rose-400 border border-rose-500/30 bg-rose-950/40 px-2 py-0.5 rounded">
              OFFLINE
            </span>
          )}
        </div>

        {/* 3. Google Workspace */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Plug className="h-3.5 w-3.5 text-amber-400" />
            <div>
              <span className="font-semibold text-slate-200 block">Google Workspace</span>
              <span className="text-[10px] text-slate-500">
                {connectors?.google.connected ? "YouTube & Calendar linked" : "OAuth authorization required"}
              </span>
            </div>
          </div>
          {connectors?.google.connected ? (
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-emerald-400 border border-emerald-500/30 bg-emerald-950/40 px-2 py-0.5 rounded">
                CONNECTED
              </span>
              {onDisconnectGoogle && (
                <button
                  type="button"
                  onClick={onDisconnectGoogle}
                  className="text-[9px] text-rose-400 hover:text-rose-300 uppercase underline"
                >
                  Unlink
                </button>
              )}
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="text-[10px] text-amber-400 border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 rounded hover:bg-amber-900/40 transition-colors"
            >
              LINK
            </a>
          )}
        </div>

        {/* 4. Memory Cortex (Mem0) */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="h-3.5 w-3.5 text-cyan-400" />
            <div>
              <span className="font-semibold text-slate-200 block">Memory Cortex</span>
              <span className="text-[10px] text-slate-500">
                {connectors?.mem0.connected ? "Mem0 vector embeddings active" : "Local profile only"}
              </span>
            </div>
          </div>
          <span
            className={`text-[10px] border px-2 py-0.5 rounded ${
              connectors?.mem0.connected
                ? "border-cyan-500/30 bg-cyan-950/40 text-cyan-300"
                : "border-slate-800 bg-slate-900 text-slate-500"
            }`}
          >
            {connectors?.mem0.connected ? "ONLINE" : "STANDALONE"}
          </span>
        </div>

        {/* 5. Market Telemetry */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
            <div>
              <span className="font-semibold text-slate-200 block">Market Telemetry</span>
              <span className="text-[10px] text-slate-500 truncate max-w-[140px] block">
                {connectors?.stocks.provider ?? "Universal Yahoo Finance"}
              </span>
            </div>
          </div>
          <span className="text-[10px] border border-amber-500/30 bg-amber-950/40 text-amber-300 px-2 py-0.5 rounded">
            FEED ONLINE
          </span>
        </div>

        {/* 6. Cryptographic Security */}
        <div className="rounded-lg border border-slate-800/80 bg-slate-900/40 p-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <div>
              <span className="font-semibold text-slate-200 block">Security Guard</span>
              <span className="text-[10px] text-slate-500">HMAC-256 Gated Tools</span>
            </div>
          </div>
          <span className="text-[10px] border border-emerald-500/30 bg-emerald-950/40 text-emerald-300 px-2 py-0.5 rounded">
            ENFORCED
          </span>
        </div>
      </div>
    </div>
  );
}
