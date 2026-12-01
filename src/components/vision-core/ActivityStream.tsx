"use client";

import { useMemo } from "react";
import { Clock, Activity, ArrowRight, ShieldCheck, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import type { ActivityEvent } from "@/lib/vision-core/event-adapter";

interface ActivityStreamProps {
  events: ActivityEvent[];
  className?: string;
}

export function ActivityStream({ events, className = "" }: ActivityStreamProps) {
  const reversedEvents = useMemo(() => [...events].reverse(), [events]);

  return (
    <div className={`core-glass rounded-xl p-3.5 border border-slate-800 shadow-xl flex flex-col ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2.5">
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-rose-500 animate-pulse" />
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
            Activity Stream
          </h3>
        </div>
        <span className="text-[10px] font-mono text-slate-500">
          {events.length} Events Logged
        </span>
      </div>

      {/* Stream Items List */}
      <div className="flex-1 overflow-y-auto space-y-2 max-h-[360px] pr-1">
        {reversedEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-6 text-center text-slate-500">
            <Clock className="h-6 w-6 text-slate-600 mb-2" />
            <p className="text-xs font-mono">Stream standby. Awaiting autonomous actions...</p>
          </div>
        ) : (
          reversedEvents.map((item) => {
            return (
              <div
                key={item.id}
                className="flex items-start gap-2.5 p-2 rounded-lg border border-slate-800/60 bg-slate-900/40 text-xs font-mono transition-all hover:border-slate-700"
              >
                <span
                  className="text-[10px] text-slate-500 shrink-0 font-mono mt-0.5"
                  suppressHydrationWarning
                >
                  {item.time}
                </span>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    {item.status === "success" ? (
                      <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                    ) : item.status === "warning" ? (
                      <ShieldCheck className="h-3 w-3 text-amber-400 shrink-0" />
                    ) : item.status === "error" ? (
                      <AlertTriangle className="h-3 w-3 text-rose-400 shrink-0" />
                    ) : (
                      <Sparkles className="h-3 w-3 text-rose-500 shrink-0" />
                    )}
                    <span className="font-semibold text-slate-200 truncate">
                      {item.title}
                    </span>
                  </div>

                  {item.details && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5 leading-tight">
                      {item.details}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
