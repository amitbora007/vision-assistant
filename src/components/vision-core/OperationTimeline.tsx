"use client";

import { CheckCircle2, Loader2, Sparkles, AlertCircle, ShieldAlert, Cpu } from "lucide-react";
import type { AICoreState } from "@/lib/vision-core/event-adapter";

interface OperationTimelineProps {
  coreState: AICoreState;
  activeToolName?: string | null;
  hasApprovalGated?: boolean;
  className?: string;
}

export function OperationTimeline({
  coreState,
  activeToolName,
  hasApprovalGated = false,
  className = "",
}: OperationTimelineProps) {
  // Determine progression index based on real application state
  // 0: Idle, 1: Perceive, 2: Understand, 3: Plan, 4: Execute/Act, 5: Verify & Respond
  let currentStep = 0;
  if (coreState === "LISTENING") currentStep = 1;
  else if (coreState === "PLANNING") currentStep = 2;
  else if (coreState === "THINKING") currentStep = 3;
  else if (coreState === "EXECUTING" || coreState === "WARNING") currentStep = 4;
  else if (coreState === "SUCCESS") currentStep = 5;

  const steps = [
    {
      id: "perceive",
      label: "PERCEIVE",
      detail: "Audio / Text Ingestion",
    },
    {
      id: "understand",
      label: "UNDERSTAND",
      detail: "Context & Vector Memory",
    },
    {
      id: "plan",
      label: "PLAN",
      detail: "Cognitive Routing",
    },
    {
      id: "execute",
      label: "EXECUTE",
      detail: activeToolName ? `Tool: ${activeToolName}` : hasApprovalGated ? "HMAC Authorization Gated" : "Subsystem Activation",
    },
    {
      id: "respond",
      label: "RESPOND",
      detail: "Verification & Transmission",
    },
  ];

  return (
    <div className={`core-glass rounded-xl p-3 border border-slate-800/80 shadow-lg ${className}`}>
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-2 mb-3">
        <div className="flex items-center gap-2">
          <Cpu className="h-3.5 w-3.5 text-rose-500 animate-pulse" />
          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-200">
            Autonomous Pipeline
          </span>
        </div>
        <span className="text-[10px] font-mono uppercase text-slate-500">
          State: <span className="text-amber-400 font-bold">{coreState}</span>
        </span>
      </div>

      {/* Responsive Horizontal Pipeline */}
      <div className="grid grid-cols-5 gap-1 sm:gap-2">
        {steps.map((step, idx) => {
          const stepIndex = idx + 1;
          const isCompleted = currentStep > stepIndex;
          const isCurrent = currentStep === stepIndex;
          const isPending = currentStep < stepIndex;

          return (
            <div
              key={step.id}
              className={`relative flex flex-col p-2 rounded-lg border transition-all duration-300 ${
                isCurrent
                  ? hasApprovalGated && step.id === "execute"
                    ? "border-amber-500/80 bg-amber-950/40 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                    : "border-rose-500/80 bg-rose-950/40 text-rose-200 shadow-[0_0_12px_rgba(225,29,72,0.25)]"
                  : isCompleted
                  ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-300/80"
                  : "border-slate-800/60 bg-slate-900/30 text-slate-500 opacity-60"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-mono font-bold tracking-wider">
                  {step.label}
                </span>
                {isCompleted && <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />}
                {isCurrent && (
                  hasApprovalGated && step.id === "execute" ? (
                    <ShieldAlert className="h-3 w-3 text-amber-400 animate-pulse shrink-0" />
                  ) : (
                    <Loader2 className="h-3 w-3 text-rose-400 animate-spin shrink-0" />
                  )
                )}
              </div>
              <span className="text-[9px] font-mono truncate text-slate-400">
                {step.detail}
              </span>

              {/* Progress Glow Underline */}
              {isCurrent && (
                <div
                  className={`absolute bottom-0 left-1 right-1 h-0.5 rounded-full ${
                    hasApprovalGated && step.id === "execute" ? "bg-amber-400" : "bg-rose-500"
                  } animate-pulse`}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
