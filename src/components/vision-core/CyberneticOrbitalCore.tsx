"use client";

import { useMemo } from "react";
import {
  Sparkles,
  Radio,
  Volume2,
  ShieldAlert,
  AlertTriangle,
  Cpu,
  Layers,
  Code2,
  Play,
  Eye,
  MessageSquare,
} from "lucide-react";
import type { AICoreState } from "@/lib/vision-core/event-adapter";

interface CyberneticOrbitalCoreProps {
  state: AICoreState;
  statusText?: string | null;
  audioActive?: boolean;
  subTitle?: string | null;
  onSelectNode?: (nodeId: string) => void;
  className?: string;
}

export function CyberneticOrbitalCore({
  state,
  statusText,
  audioActive = false,
  subTitle,
  onSelectNode,
  className = "",
}: CyberneticOrbitalCoreProps) {
  const bars = useMemo(() => Array.from({ length: 28 }, (_, i) => i), []);

  const visualConfig = useMemo(() => {
    switch (state) {
      case "LISTENING":
        return {
          label: "Acoustic Reception Active",
          badgeClass: "border-emerald-500/50 bg-emerald-950/60 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.3)]",
          mindStoneGlow: "shadow-[0_0_60px_rgba(16,185,129,0.7)] bg-emerald-400",
          innerCore: "from-emerald-300 via-teal-400 to-emerald-600",
          ringColor: "border-emerald-500/50",
          satelliteBorder: "border-emerald-500/40 text-emerald-300 bg-emerald-950/60",
          barColor: "bg-emerald-400 shadow-[0_0_6px_#10B981]",
          waveformAnimation: "animate-[wave-bounce_0.6s_ease-in-out_infinite]",
          statusIcon: Radio,
        };
      case "THINKING":
        return {
          label: "Neural Cognition & Model Inference",
          badgeClass: "border-rose-500/50 bg-rose-950/60 text-rose-300 shadow-[0_0_16px_rgba(225,29,72,0.35)]",
          mindStoneGlow: "shadow-[0_0_65px_rgba(225,29,72,0.8)] bg-rose-500",
          innerCore: "from-rose-400 via-rose-500 to-amber-600",
          ringColor: "border-rose-500/60",
          satelliteBorder: "border-rose-500/50 text-rose-300 bg-rose-950/60",
          barColor: "bg-rose-400 shadow-[0_0_6px_#E11D48]",
          waveformAnimation: "animate-[wave-bounce_0.8s_ease-in-out_infinite]",
          statusIcon: Sparkles,
        };
      case "PLANNING":
        return {
          label: "Autonomous Strategy Synthesis",
          badgeClass: "border-amber-500/50 bg-amber-950/60 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
          mindStoneGlow: "shadow-[0_0_55px_rgba(245,158,11,0.75)] bg-amber-400",
          innerCore: "from-yellow-200 via-amber-400 to-amber-600",
          ringColor: "border-amber-500/50",
          satelliteBorder: "border-amber-500/50 text-amber-300 bg-amber-950/60",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_1.2s_ease-in-out_infinite]",
          statusIcon: Cpu,
        };
      case "EXECUTING":
        return {
          label: "Tool Pipeline Dispatched",
          badgeClass: "border-crimson/60 bg-red-950/70 text-rose-200 shadow-[0_0_20px_rgba(225,29,72,0.45)]",
          mindStoneGlow: "shadow-[0_0_70px_rgba(225,29,72,0.95)] bg-rose-500",
          innerCore: "from-rose-300 via-red-500 to-amber-500",
          ringColor: "border-rose-400/70",
          satelliteBorder: "border-rose-400/60 text-rose-200 bg-red-950/80",
          barColor: "bg-rose-400 shadow-[0_0_8px_#E11D48]",
          waveformAnimation: "animate-[wave-bounce_0.5s_ease-in-out_infinite]",
          statusIcon: Cpu,
        };
      case "SUCCESS":
        return {
          label: "Acoustic Transmission Active",
          badgeClass: "border-amber-500/50 bg-amber-950/60 text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.3)]",
          mindStoneGlow: "shadow-[0_0_55px_rgba(245,158,11,0.8)] bg-amber-400",
          innerCore: "from-amber-200 via-amber-400 to-rose-500",
          ringColor: "border-amber-500/50",
          satelliteBorder: "border-amber-500/50 text-amber-300 bg-amber-950/60",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_0.7s_ease-in-out_infinite]",
          statusIcon: Volume2,
        };
      case "WARNING":
        return {
          label: "Human Authorization Required",
          badgeClass: "border-amber-500/60 bg-amber-950/80 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.4)]",
          mindStoneGlow: "shadow-[0_0_60px_rgba(245,158,11,0.9)] bg-amber-400",
          innerCore: "from-amber-300 via-yellow-500 to-rose-600",
          ringColor: "border-amber-500/60",
          satelliteBorder: "border-amber-500/70 text-amber-200 bg-amber-950/80",
          barColor: "bg-amber-400 shadow-[0_0_6px_#F59E0B]",
          waveformAnimation: "animate-[wave-bounce_1.0s_ease-in-out_infinite]",
          statusIcon: ShieldAlert,
        };
      case "ERROR":
        return {
          label: "Operational Disruption",
          badgeClass: "border-rose-600/70 bg-rose-950/80 text-rose-200 shadow-[0_0_20px_rgba(225,29,72,0.5)]",
          mindStoneGlow: "shadow-[0_0_65px_rgba(225,29,72,0.95)] bg-rose-600",
          innerCore: "from-rose-500 via-red-600 to-rose-900",
          ringColor: "border-rose-600/70",
          satelliteBorder: "border-rose-500/60 text-rose-200 bg-rose-950/80",
          barColor: "bg-rose-500 shadow-[0_0_6px_#E11D48]",
          waveformAnimation: "",
          statusIcon: AlertTriangle,
        };
      case "IDLE":
      default:
        return {
          label: "Autonomous Standby · Say 'Wake Up'",
          badgeClass: "border-slate-800/80 bg-slate-900/60 text-slate-400",
          mindStoneGlow: "shadow-[0_0_40px_rgba(225,29,72,0.45)] bg-rose-600",
          innerCore: "from-rose-500 via-rose-700 to-slate-900",
          ringColor: "border-rose-500/30",
          satelliteBorder: "border-slate-800 text-slate-400 bg-slate-900/60 hover:border-rose-500/50 hover:text-rose-300",
          barColor: "bg-slate-700",
          waveformAnimation: "",
          statusIcon: Sparkles,
        };
    }
  }, [state]);

  const StatusIcon = visualConfig.statusIcon;

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none overflow-hidden py-3 px-2 ${className}`}
    >
      {/* ======================================================== */}
      {/* 1. MASTER 3D HOLOGRAPHIC ORBITAL STAGE                    */}
      {/* ======================================================== */}
      <div className="relative flex h-[310px] sm:h-[350px] w-full max-w-[420px] items-center justify-center">
        {/* Glowing Floor Pedestal (Concentric Ellipses & Vertical Light Beacons) */}
        <div className="absolute bottom-6 flex flex-col items-center justify-center pointer-events-none">
          {/* Ground Reflection Rings */}
          <div className="h-20 w-72 rounded-full border border-amber-500/30 bg-gradient-to-t from-amber-500/10 to-transparent blur-[1px] animate-pedestal" />
          <div className="absolute h-14 w-52 rounded-full border border-rose-500/40 bg-rose-500/10 blur-[1px]" />
          <div className="absolute h-6 w-32 rounded-full bg-gradient-to-r from-rose-500/40 via-amber-500/50 to-rose-500/40 shadow-[0_0_35px_rgba(245,158,11,0.6)]" />

          {/* Vertical Holographic Light Emitters */}
          <div className="absolute bottom-3 h-32 w-1.5 bg-gradient-to-t from-amber-400/60 via-rose-500/30 to-transparent blur-[1px]" />
          <div className="absolute bottom-3 h-24 w-12 bg-gradient-to-t from-rose-500/20 via-amber-500/10 to-transparent blur-md" />
        </div>

        {/* 3D Tilted Perspective Ring System (matching the reference image's tilted orbits) */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {/* Outermost Golden Holographic Orbit */}
          <div
            className={`absolute h-[280px] sm:h-[310px] w-[280px] sm:w-[310px] rounded-full border border-dashed transition-all duration-700 opacity-60 ${visualConfig.ringColor} animate-orbital-tilt`}
          />

          {/* Middle Crimson Counter-Rotating Tilted Orbit */}
          <div
            className={`absolute h-[230px] sm:h-[250px] w-[230px] sm:w-[250px] rounded-full border border-dotted transition-all duration-700 opacity-70 border-rose-500/50 animate-orbital-tilt-reverse`}
          />

          {/* Inner Golden Elliptical Orbit Track */}
          <div
            className="absolute h-[180px] sm:h-[200px] w-[180px] sm:w-[200px] rounded-full border border-amber-500/40 opacity-80"
            style={{ transform: "perspective(700px) rotateX(68deg)" }}
          />

          {/* Concentric Spherical Latitude Wireframe (subtle grid lines) */}
          <div
            className="absolute h-[150px] sm:h-[160px] w-[150px] sm:w-[160px] rounded-full border border-slate-700/30 opacity-40"
            style={{ transform: "perspective(700px) rotateY(45deg)" }}
          />
        </div>

        {/* ======================================================== */}
        {/* 2. SATELLITE ORBITAL NODES (6 Floating Badges from Ref)  */}
        {/* ======================================================== */}
        {/* Top Node (12 o'clock): Sparkles / Mind Intel */}
        <button
          type="button"
          onClick={() => onSelectNode?.("intel")}
          className={`absolute top-2 sm:top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 shadow-lg ${visualConfig.satelliteBorder}`}
          title="Neural Intelligence & Cascade Status"
        >
          <Sparkles className="h-4 w-4" />
        </button>

        {/* Top Right Node (2 o'clock): Layers / Architecture Stack */}
        <button
          type="button"
          onClick={() => onSelectNode?.("stack")}
          className={`absolute top-12 right-6 sm:right-10 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 shadow-lg ${visualConfig.satelliteBorder}`}
          title="Holographic Multi-Layer Stack"
        >
          <Layers className="h-3.5 w-3.5" />
        </button>

        {/* Bottom Right Node (4 o'clock): Code </> / Tool Network */}
        <button
          type="button"
          onClick={() => onSelectNode?.("tools")}
          className={`absolute bottom-16 sm:bottom-18 right-4 sm:right-8 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 shadow-lg ${visualConfig.satelliteBorder}`}
          title="Autonomous Tool Network Matrix"
        >
          <Code2 className="h-3.5 w-3.5" />
        </button>

        {/* Bottom Node (6 o'clock): Play ▶ / Autonomous Execution */}
        <button
          type="button"
          onClick={() => onSelectNode?.("execute")}
          className={`absolute bottom-3 sm:bottom-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-400 bg-gradient-to-br from-amber-500/40 via-rose-950/80 to-amber-950 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.6)] transition-all duration-300 hover:scale-110`}
          title="Autonomous Action & Directive Execution"
        >
          <Play className="h-4 w-4 fill-amber-300 ml-0.5" />
        </button>

        {/* Bottom Left Node (8 o'clock): Eye / Vision Perception */}
        <button
          type="button"
          onClick={() => onSelectNode?.("perception")}
          className={`absolute bottom-16 sm:bottom-18 left-4 sm:left-8 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 shadow-lg ${visualConfig.satelliteBorder}`}
          title="Vision Perception & Context Ingestion"
        >
          <Eye className="h-3.5 w-3.5" />
        </button>

        {/* Top Left Node (10 o'clock): Message / Conversation Cortex */}
        <button
          type="button"
          onClick={() => onSelectNode?.("chat")}
          className={`absolute top-12 left-6 sm:left-10 z-20 flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 shadow-lg ${visualConfig.satelliteBorder}`}
          title="Conversation Cortex & Directive Stream"
        >
          <MessageSquare className="h-3.5 w-3.5" />
        </button>

        {/* ======================================================== */}
        {/* 3. CENTERPIECE: GLOWING MIND STONE ELEMENT              */}
        {/* ======================================================== */}
        <div className="relative z-10 flex flex-col items-center justify-center">
          {/* Outer Gyroscopic Concentric Reticle */}
          <div className="relative flex h-32 w-32 items-center justify-center">
            {/* Spinning Golden Reticle Orbit */}
            <div
              className={`absolute h-32 w-32 rounded-full border border-dashed transition-all duration-700 ${visualConfig.ringColor} animate-core-orbit`}
            />

            {/* Inner Crimson Counter-Spinning Reticle */}
            <div className="absolute h-24 w-24 rounded-full border border-dotted border-rose-500/60 animate-core-orbit-reverse" />

            {/* Concentric Cardinal Targeting Brackets */}
            <div className="absolute inset-0 flex items-center justify-between pointer-events-none opacity-50 px-1">
              <div className="h-3 w-0.5 bg-rose-500/80 shadow-[0_0_6px_#E11D48]" />
              <div className="h-3 w-0.5 bg-rose-500/80 shadow-[0_0_6px_#E11D48]" />
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-between pointer-events-none opacity-50 py-1">
              <div className="w-3 h-0.5 bg-amber-500/80 shadow-[0_0_6px_#F59E0B]" />
              <div className="w-3 h-0.5 bg-amber-500/80 shadow-[0_0_6px_#F59E0B]" />
            </div>

            {/* Central Diamond Mind Stone */}
            <div className="relative flex h-16 w-16 items-center justify-center">
              {/* Outer Pulsing Energy Aura */}
              <div
                className={`h-12 w-12 rotate-45 rounded-sm transition-all duration-500 animate-core-pulse ${visualConfig.mindStoneGlow}`}
              >
                {/* Crystalline Multi-Facet Refraction */}
                <div
                  className={`absolute inset-1 rounded-sm bg-gradient-to-br transition-all duration-500 opacity-95 ${visualConfig.innerCore}`}
                />
              </div>

              {/* Glowing Singularity Focal Node */}
              <div className="absolute h-3 w-3 rounded-full bg-white shadow-[0_0_12px_#FFFFFF] animate-pulse" />
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. ACOUSTIC 28-BAND WAVEFORM SPECTRUM                   */}
      {/* ======================================================== */}
      <div className="mt-1 flex items-center justify-center gap-0.5 h-6">
        {bars.map((i) => {
          const delay = (i * 0.035).toFixed(2);
          const isMid = i >= 10 && i <= 17;
          const initialHeight =
            audioActive || state === "LISTENING" || state === "SUCCESS"
              ? isMid
                ? "h-5"
                : "h-3"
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

      {/* ======================================================== */}
      {/* 5. TACTICAL STATUS BADGE & TELEMETRY LABELS             */}
      {/* ======================================================== */}
      <div className="mt-2 flex flex-col items-center gap-1">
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
