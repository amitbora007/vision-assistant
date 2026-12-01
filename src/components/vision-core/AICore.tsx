"use client";

import { useMemo } from "react";
import { Sparkles, Radio, Volume2, ShieldAlert, AlertTriangle, CheckCircle2, Cpu } from "lucide-react";
import type { AICoreState } from "@/lib/vision-core/event-adapter";

interface AICoreProps {
  state: AICoreState;
  statusText?: string | null;
  audioActive?: boolean;
  subTitle?: string | null;
  className?: string;
}

export function AICore({
  state,
  statusText,
  audioActive = false,
  subTitle,
  className = "",
}: AICoreProps) {
  const bars = useMemo(() => Array.from({ length: 24 }, (_, i) => i), []);

  const visualConfig = useMemo(() => {
    switch (state) {
      case "LISTENING":
        return {
          label: "Active Acoustic Reception",
          badgeClass: "border-emerald-500/50 bg-emerald-950/60 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.3)]",
          coreGlow: "shadow-[0_0_50px_rgba(16,185,129,0.65)] bg-emerald-400",
          innerCore: "from-emerald-300 via-teal-400 to-emerald-600",
          orbitClass: "border-emerald-500/50 animate-core-orbit-fast",
          orbitReverseClass: "border-teal-400/40 animate-core-orbit-reverse",
          barColor: "bg-emerald-400 shadow-[0_0_6px_#10B981]",
          waveformAnimation: "animate-[wave-bounce_0.6s_ease-in-out_infinite]",
          statusIcon: Radio,
        };
      case "THINKING":
        return {
          label: "Neural Cognition & Model Inference",
          badgeClass: "border-rose-500/50 bg-rose-950/60 text-rose-300 shadow-[0_0_16px_rgba(225,29,72,0.35)]",
          coreGlow: "shadow-[0_0_55px_rgba(225,29,72,0.7)] bg-rose-500",
          innerCore: "from-rose-400 via-rose-500 to-amber-600",
          orbitClass: "border-rose-500/60 animate-core-orbit-fast",
          orbitReverseClass: "border-amber-500/50 animate-core-orbit-reverse",
          barColor: "bg-rose-400 shadow-[0_0_6px_#E11D48]",
          waveformAnimation: "animate-[wave-bounce_0.9s_ease-in-out_infinite]",
          statusIcon: Sparkles,
        };
      case "PLANNING":
        return {
          label: "Synthesizing Execution Plan",
          badgeClass: "border-amber-500/50 bg-amber-950/60 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
          coreGlow: "shadow-[0_0_45px_rgba(245,158,11,0.65)] bg-amber-400",
          innerCore: "from-yellow-200 via-amber-400 to-amber-600",
          orbitClass: "border-amber-500/50 animate-core-orbit",
          orbitReverseClass: "border-yellow-400/30 animate-core-orbit-reverse",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_1.4s_ease-in-out_infinite]",
          statusIcon: Cpu,
        };
      case "EXECUTING":
        return {
          label: "Tool Pipeline Dispatched",
          badgeClass: "border-crimson/60 bg-red-950/70 text-rose-200 shadow-[0_0_20px_rgba(225,29,72,0.45)]",
          coreGlow: "shadow-[0_0_60px_rgba(225,29,72,0.85)] bg-rose-500",
          innerCore: "from-rose-300 via-red-500 to-amber-500",
          orbitClass: "border-rose-400/70 animate-core-orbit-fast",
          orbitReverseClass: "border-amber-400/60 animate-core-orbit-reverse",
          barColor: "bg-rose-400 shadow-[0_0_8px_#E11D48]",
          waveformAnimation: "animate-[wave-bounce_0.5s_ease-in-out_infinite]",
          statusIcon: Cpu,
        };
      case "SUCCESS":
        return {
          label: "Acoustic Vocalization & Transmission",
          badgeClass: "border-amber-500/50 bg-amber-950/60 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
          coreGlow: "shadow-[0_0_45px_rgba(245,158,11,0.7)] bg-amber-400",
          innerCore: "from-amber-200 via-amber-400 to-rose-500",
          orbitClass: "border-amber-500/40 animate-core-orbit",
          orbitReverseClass: "border-amber-400/30 animate-core-orbit-reverse",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_0.8s_ease-in-out_infinite]",
          statusIcon: Volume2,
        };
      case "WARNING":
        return {
          label: "Human Authorization Required",
          badgeClass: "border-amber-500/60 bg-amber-950/80 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.4)]",
          coreGlow: "shadow-[0_0_50px_rgba(245,158,11,0.8)] bg-amber-400",
          innerCore: "from-amber-300 via-yellow-500 to-rose-600",
          orbitClass: "border-amber-500/70 animate-core-orbit",
          orbitReverseClass: "border-rose-500/50 animate-core-orbit-reverse",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_1.2s_ease-in-out_infinite]",
          statusIcon: ShieldAlert,
        };
      case "ERROR":
        return {
          label: "Operational Disruption",
          badgeClass: "border-rose-600/70 bg-rose-950/80 text-rose-200 shadow-[0_0_20px_rgba(225,29,72,0.5)]",
          coreGlow: "shadow-[0_0_55px_rgba(225,29,72,0.9)] bg-rose-600",
          innerCore: "from-rose-500 via-red-600 to-rose-900",
          orbitClass: "border-rose-600/80",
          orbitReverseClass: "border-rose-500/40",
          barColor: "bg-rose-500 shadow-[0_0_6px_#E11D48]",
          waveformAnimation: "",
          statusIcon: AlertTriangle,
        };
      case "IDLE":
      default:
        return {
          label: "Autonomous Standby · Listening for 'Wake Up'",
          badgeClass: "border-slate-800/80 bg-slate-900/60 text-slate-400",
          coreGlow: "shadow-[0_0_30px_rgba(225,29,72,0.35)] bg-rose-600",
          innerCore: "from-rose-500 via-rose-700 to-slate-900",
          orbitClass: "border-slate-800 animate-core-orbit",
          orbitReverseClass: "border-slate-800/60 animate-core-orbit-reverse",
          barColor: "bg-slate-700",
          waveformAnimation: "",
          statusIcon: Sparkles,
        };
    }
  }, [state]);

  const StatusIcon = visualConfig.statusIcon;

  return (
    <div className={`relative mx-auto my-2 flex flex-col items-center justify-center select-none ${className}`}>
      {/* Reticle HUD Container */}
      <div className="relative flex h-28 w-28 items-center justify-center">
        {/* Outermost Gyroscopic Orbit */}
        <div
          className={`absolute h-28 w-28 rounded-full border border-dashed transition-all duration-700 ${visualConfig.orbitClass}`}
        />

        {/* Inner Counter-Rotating Gyroscopic Orbit */}
        <div
          className={`absolute h-22 w-22 rounded-full border border-dotted transition-all duration-700 ${visualConfig.orbitReverseClass}`}
        />

        {/* Concentric Cardinal Targeting Brackets */}
        <div className="absolute inset-0 flex items-center justify-between pointer-events-none opacity-40">
          <div className="h-2 w-0.5 bg-rose-500/60" />
          <div className="h-2 w-0.5 bg-rose-500/60" />
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-between pointer-events-none opacity-40">
          <div className="w-2 h-0.5 bg-rose-500/60" />
          <div className="w-2 h-0.5 bg-rose-500/60" />
        </div>

        {/* Central Geometric Energy Core */}
        <div className="relative flex h-12 w-12 items-center justify-center">
          {/* Outer Breathing Energy Halo */}
          <div
            className={`h-9 w-9 rotate-45 rounded-sm transition-all duration-500 animate-core-pulse ${visualConfig.coreGlow}`}
          >
            {/* Crystalline Core Facet Refraction */}
            <div
              className={`absolute inset-1 rounded-sm bg-gradient-to-br transition-all duration-500 opacity-95 ${visualConfig.innerCore}`}
            />
          </div>

          {/* Core Singularity Focal Node */}
          <div className="absolute h-2 w-2 rounded-full bg-white shadow-[0_0_8px_#FFFFFF]" />
        </div>
      </div>

      {/* Acoustic Frequency Waveform (24-Band Responsive Spectrum) */}
      <div className="mt-2 flex items-center justify-center gap-0.5 h-6">
        {bars.map((i) => {
          const delay = (i * 0.04).toFixed(2);
          const isMid = i >= 8 && i <= 15;
          const initialHeight = audioActive || state === "LISTENING" || state === "SUCCESS"
            ? isMid ? "h-5" : "h-3"
            : "h-1";

          return (
            <span
              key={i}
              style={{ animationDelay: `${delay}s` }}
              className={`w-0.5 rounded-full transition-all duration-300 ${initialHeight} ${visualConfig.barColor} ${
                audioActive || state !== "IDLE" ? visualConfig.waveformAnimation : "opacity-30"
              }`}
            />
          );
        })}
      </div>

      {/* State Badge & Dynamic Status Display */}
      <div className="mt-2.5 flex flex-col items-center gap-1">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-mono tracking-wider uppercase transition-all duration-300 border ${visualConfig.badgeClass}`}
        >
          <StatusIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{statusText || visualConfig.label}</span>
        </span>
        {subTitle && (
          <span className="text-[10px] font-mono text-slate-400 tracking-wide uppercase">
            {subTitle}
          </span>
        )}
      </div>
    </div>
  );
}
