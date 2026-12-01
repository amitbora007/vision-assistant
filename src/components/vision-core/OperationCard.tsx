"use client";

import { useState } from "react";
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
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  Loader2,
} from "lucide-react";
import type { ToolOperation } from "@/lib/vision-core/event-adapter";

interface OperationCardProps {
  operation: ToolOperation;
  onApprove?: (approvalId: string) => void;
  onVeto?: (approvalId: string) => void;
  className?: string;
}

const TOOL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  getStockResearch: TrendingUp,
  testDatabaseConnection: Database,
  getYouTubeChannelOverview: Radio,
  listCalendarEvents: Calendar,
  listPendingCommentDrafts: MessageSquare,
  saveCommentDraft: ShieldCheck,
  publishYouTubeComment: Send,
  createCalendarEvent: CalendarPlus,
  registerMcpServer: Cpu,
};

export function OperationCard({
  operation,
  onApprove,
  onVeto,
  className = "",
}: OperationCardProps) {
  const [expanded, setExpanded] = useState(false);

  const IconComponent = TOOL_ICONS[operation.toolName] || Cpu;
  const isApprovalRequested = operation.status === "approval-requested";
  const isCompleted = operation.status === "completed";
  const isRunning = operation.status === "running";
  const isFailed = operation.status === "failed";
  const isVetoed = operation.status === "vetoed";

  return (
    <div
      className={`rounded-xl border transition-all duration-300 ${
        isApprovalRequested
          ? "border-amber-500/70 bg-amber-950/30 shadow-[0_0_18px_rgba(245,158,11,0.2)]"
          : isCompleted
          ? "border-slate-800 bg-slate-900/60 hover:border-slate-700"
          : isRunning
          ? "border-rose-500/60 bg-rose-950/30 shadow-[0_0_18px_rgba(225,29,72,0.2)]"
          : "border-slate-800/80 bg-slate-900/40"
      } ${className}`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between p-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-8 w-8 items-center justify-center rounded-lg border shrink-0 ${
              isApprovalRequested
                ? "border-amber-500/50 bg-amber-500/10 text-amber-400"
                : isCompleted
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                : isRunning
                ? "border-rose-500/50 bg-rose-500/10 text-rose-400 animate-pulse"
                : "border-slate-700 bg-slate-800 text-slate-400"
            }`}
          >
            <IconComponent className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-100 font-mono tracking-wide truncate">
                {operation.displayName}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border shrink-0 ${
                  isApprovalRequested
                    ? "border-amber-500/60 bg-amber-950/60 text-amber-300"
                    : isCompleted
                    ? "border-emerald-500/50 bg-emerald-950/50 text-emerald-300"
                    : isRunning
                    ? "border-rose-500/50 bg-rose-950/50 text-rose-300 animate-pulse"
                    : isFailed
                    ? "border-rose-800 bg-rose-950 text-rose-400"
                    : "border-slate-700 bg-slate-800 text-slate-400"
                }`}
              >
                {operation.status}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">
              {operation.description}
            </p>
          </div>
        </div>

        {/* Action / Expansion Trigger */}
        <div className="flex items-center gap-2 shrink-0 ml-2">
          {isRunning && <Loader2 className="h-3.5 w-3.5 text-rose-400 animate-spin" />}
          {isCompleted && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
          {isFailed && <XCircle className="h-4 w-4 text-rose-400" />}

          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="rounded p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
            title={expanded ? "Hide payload" : "Inspect payload"}
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* HUMAN-IN-THE-LOOP APPROVAL CONTROLS */}
      {isApprovalRequested && operation.approvalId && (
        <div className="border-t border-amber-500/20 bg-amber-950/20 p-3">
          <div className="flex items-center justify-between text-xs text-amber-300 mb-2 font-mono">
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
              Cryptographic Human Authorization Required
            </span>
            <span className="text-[10px] text-amber-400/80">HMAC-256 Gated</span>
          </div>

          <div className="flex items-center justify-end gap-2 mt-3">
            {onVeto && (
              <button
                type="button"
                onClick={() => onVeto(operation.approvalId!)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-mono text-slate-300 hover:border-rose-600 hover:text-rose-300 transition-all"
              >
                <XCircle className="h-3.5 w-3.5 text-rose-400" />
                Veto Action
              </button>
            )}
            {onApprove && (
              <button
                type="button"
                onClick={() => onApprove(operation.approvalId!)}
                className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-4 py-1.5 text-xs font-mono font-semibold text-white shadow-md hover:from-amber-500 hover:to-rose-500 transition-all"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Authorize Execution
              </button>
            )}
          </div>
        </div>
      )}

      {/* EXPANDABLE PAYLOAD & RESULT INSPECTOR */}
      {expanded && (
        <div className="border-t border-slate-800/80 bg-slate-950/70 p-3 space-y-2 text-xs font-mono">
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-1">
              Parameters:
            </span>
            <pre className="max-h-40 overflow-x-auto rounded-lg bg-slate-900/90 p-2.5 text-[11px] text-amber-300 border border-slate-800">
              {JSON.stringify(operation.args, null, 2)}
            </pre>
          </div>

          {operation.output !== undefined && (
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-1">
                Return Output:
              </span>
              <pre className="max-h-48 overflow-x-auto rounded-lg bg-slate-900/90 p-2.5 text-[11px] text-emerald-300 border border-slate-800">
                {JSON.stringify(operation.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
