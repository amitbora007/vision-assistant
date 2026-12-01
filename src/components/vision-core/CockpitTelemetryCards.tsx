"use client";

import { useMemo } from "react";
import {
  TrendingUp,
  Brain,
  Cpu,
  Layers,
  CheckCircle2,
  Activity,
  GitBranch,
  ShieldCheck,
  Database,
  Radio,
  ArrowRight,
} from "lucide-react";
import type { ToolOperation } from "@/lib/vision-core/event-adapter";

// ========================================================
// 1. LEFT CARD 1: TELEMETRY WAVEFORM MONITOR
// ========================================================
export function TelemetryWaveformCard({
  active = false,
  className = "",
}: {
  active?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`core-glass-crimson rounded-xl p-3 border border-rose-500/30 flex flex-col justify-between ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
        <span className="flex items-center gap-1.5 uppercase font-bold text-rose-300">
          <Activity className="h-3 w-3 text-rose-400 animate-pulse" />
          Neural Resonance
        </span>
        <span className="text-[10px] text-amber-400 font-mono">48.2 kHz</span>
      </div>

      {/* Futuristic Multi-Sine Harmonic Waveform */}
      <div className="relative h-16 w-full flex items-center justify-center overflow-hidden">
        <svg
          viewBox="0 0 200 60"
          className="w-full h-full preserve-3d"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Background Grid Lines */}
          <line x1="0" y1="15" x2="200" y2="15" stroke="rgba(225,29,72,0.15)" strokeDasharray="3 3" />
          <line x1="0" y1="30" x2="200" y2="30" stroke="rgba(245,158,11,0.2)" strokeDasharray="2 2" />
          <line x1="0" y1="45" x2="200" y2="45" stroke="rgba(225,29,72,0.15)" strokeDasharray="3 3" />

          {/* Primary Crimson Wave */}
          <path
            d="M 0 30 Q 25 5, 50 30 T 100 30 T 150 30 T 200 30"
            stroke="url(#crimsonGrad)"
            strokeWidth="2.5"
            strokeLinecap="round"
            className={active ? "animate-pulse" : ""}
          />

          {/* Secondary Golden Harmonic Wave */}
          <path
            d="M 0 30 Q 25 48, 50 30 T 100 30 T 150 12 T 200 30"
            stroke="url(#goldGrad)"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Tertiary Subtle Fill Aura */}
          <path
            d="M 0 30 Q 25 5, 50 30 T 100 30 T 150 30 T 200 30 L 200 60 L 0 60 Z"
            fill="url(#areaGrad)"
            opacity="0.25"
          />

          <defs>
            <linearGradient id="crimsonGrad" x1="0" y1="0" x2="200" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#BE123C" />
            </linearGradient>
            <linearGradient id="goldGrad" x1="0" y1="0" x2="200" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="70%" stopColor="#FBBF24" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
            <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E11D48" />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 pt-1 border-t border-slate-800/80">
        <span>Harmonic: 0.94 PITCH</span>
        <span className="text-emerald-400">SYNC LOCKED</span>
      </div>
    </div>
  );
}

// ========================================================
// 2. LEFT CARD 2: RADIAL GAUGE DONUT (Context / Memory)
// ========================================================
export function RadialDonutGauge({
  percentage = 74,
  label = "Context Cortex",
  className = "",
}: {
  percentage?: number;
  label?: string;
  className?: string;
}) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div
      className={`core-glass rounded-xl p-3 border border-slate-800/80 flex items-center justify-between gap-3 ${className}`}
    >
      <div className="flex flex-col space-y-1">
        <span className="text-[10px] uppercase font-bold tracking-wider text-amber-300 font-mono flex items-center gap-1">
          <Brain className="h-3 w-3 text-amber-400" />
          {label}
        </span>
        <p className="text-xs text-slate-300 font-mono font-semibold">
          {percentage}% Synchronized
        </p>
        <span className="text-[9px] text-slate-500 font-mono">
          Mem0 Vector + Local Token Window
        </span>
      </div>

      {/* SVG Circular Donut Gauge */}
      <div className="relative flex items-center justify-center shrink-0">
        <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            className="text-slate-800/80"
            strokeWidth="5"
            stroke="currentColor"
            fill="transparent"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            strokeWidth="5.5"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            stroke="url(#donutGrad)"
            fill="transparent"
            className="transition-all duration-700"
          />
          <defs>
            <linearGradient id="donutGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#E11D48" />
            </linearGradient>
          </defs>
        </svg>
        <span className="absolute text-[11px] font-bold font-mono text-slate-100">
          {percentage}%
        </span>
      </div>
    </div>
  );
}

// ========================================================
// 3. LEFT CARD 3: AUTONOMOUS DECISION TREE HIERARCHY
// ========================================================
export function DecisionTreeCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`core-glass rounded-xl p-3 border border-slate-800/80 flex flex-col space-y-2 ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span className="flex items-center gap-1.5 uppercase font-bold text-amber-300">
          <GitBranch className="h-3 w-3 text-amber-400" />
          Pipeline Decision Tree
        </span>
        <span className="text-[9px] text-emerald-400">AUTONOMOUS</span>
      </div>

      {/* Visual Hierarchical Node Network matching the reference image's flowchart */}
      <div className="flex flex-col items-center space-y-1.5 py-1">
        {/* Root Node: Directive */}
        <div className="rounded-md border border-rose-500/50 bg-rose-950/60 px-2.5 py-1 text-[10px] font-mono font-semibold text-rose-200 shadow-md">
          Ingested Directive
        </div>

        {/* Vertical Connector Line */}
        <div className="h-2 w-px bg-gradient-to-b from-rose-500 to-amber-500" />

        {/* Branch Level 1: Split to Tools & Memory */}
        <div className="relative w-full flex items-center justify-center">
          {/* Horizontal crossbar */}
          <div className="absolute top-0 w-36 h-px bg-amber-500/40" />

          <div className="flex items-center justify-between w-44 pt-2">
            <div className="rounded-md border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 text-[9px] font-mono text-amber-200">
              Tool Matrix
            </div>
            <div className="rounded-md border border-cyan-500/40 bg-cyan-950/40 px-2 py-0.5 text-[9px] font-mono text-cyan-200">
              Mem0 Cortex
            </div>
          </div>
        </div>

        {/* Convergence to Execution */}
        <div className="h-1.5 w-px bg-amber-500/40" />
        <div className="rounded-md border border-emerald-500/40 bg-emerald-950/40 px-2 py-0.5 text-[9px] font-mono text-emerald-300 flex items-center gap-1">
          <ShieldCheck className="h-2.5 w-2.5" />
          HMAC-256 Gate
        </div>
      </div>
    </div>
  );
}

// ========================================================
// 4. LEFT CARD 4: MULTI-BAR TELEMETRY METERS
// ========================================================
export function MultiBarStatusCard({
  latencyMs = 82,
  groqStatus = "Standby",
  dbConnected = true,
  geminiModel = "Gemini",
  groqModel = "Groq LPU",
  className = "",
}: {
  latencyMs?: number;
  groqStatus?: string;
  dbConnected?: boolean;
  geminiModel?: string;
  groqModel?: string;
  className?: string;
}) {
  return (
    <div
      className={`core-glass rounded-xl p-3 border border-slate-800/80 flex flex-col space-y-2.5 ${className}`}
    >
      <div className="text-[10px] uppercase font-mono font-bold text-slate-400 tracking-wider">
        System Telemetry Channels
      </div>

      {/* Bar 1: Gemini Primary Brain */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-300 truncate max-w-[170px]" title={geminiModel}>
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span className="truncate">{geminiModel}</span>
          </span>
          <span className="text-amber-300">{latencyMs}ms</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 w-[78%]" />
        </div>
      </div>

      {/* Bar 2: Groq Cascade */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-300 truncate max-w-[170px]" title={groqModel}>
            <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0" />
            <span className="truncate">{groqModel}</span>
          </span>
          <span className="text-rose-300">{groqStatus}</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400 w-[45%]" />
        </div>
      </div>

      {/* Bar 3: Neon PostgreSQL */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span
              className={`h-2 w-2 rounded-full ${
                dbConnected ? "bg-emerald-400" : "bg-rose-500"
              }`}
            />
            Neon Database
          </span>
          <span className={dbConnected ? "text-emerald-300" : "text-rose-400"}>
            {dbConnected ? "Online" : "Offline"}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full ${
              dbConnected
                ? "bg-gradient-to-r from-emerald-500 to-teal-400 w-[92%]"
                : "bg-rose-600 w-[20%]"
            }`}
          />
        </div>
      </div>
    </div>
  );
}

// ========================================================
// 5. RIGHT CARD 1: HOLOGRAPHIC 3D LAYERED STACK
// ========================================================
export function HolographicStackCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`core-glass-crimson rounded-xl p-3 border border-rose-500/30 flex flex-col items-center justify-between min-h-[140px] relative overflow-hidden ${className}`}
    >
      <div className="w-full flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1 z-10">
        <span className="flex items-center gap-1.5 uppercase font-bold text-amber-300">
          <Layers className="h-3 w-3 text-amber-400" />
          Holographic Stack
        </span>
        <span className="text-[10px] text-rose-400 font-mono">3 LAYERS</span>
      </div>

      {/* Isometric Layered Rhomboids matching the reference image's top right card */}
      <div className="relative h-24 w-full flex items-center justify-center my-1 animate-isometric-float">
        {/* Layer 3: Top Amber Rhomboid (Dynamic MCP) */}
        <div
          className="absolute -top-1 w-24 h-11 rounded-lg border border-amber-400/80 bg-gradient-to-br from-amber-500/30 to-amber-950/60 shadow-[0_0_16px_rgba(245,158,11,0.5)] z-30 flex items-center justify-center text-[9px] font-mono text-amber-200 font-bold"
          style={{ transform: "perspective(500px) rotateX(55deg) rotateZ(-30deg)" }}
        >
          Dynamic MCP
        </div>

        {/* Layer 2: Middle Crimson Rhomboid (Neon PostgreSQL) */}
        <div
          className="absolute top-4 w-24 h-11 rounded-lg border border-rose-500/70 bg-gradient-to-br from-rose-600/30 to-rose-950/60 shadow-[0_0_14px_rgba(225,29,72,0.4)] z-20 flex items-center justify-center text-[9px] font-mono text-rose-200"
          style={{ transform: "perspective(500px) rotateX(55deg) rotateZ(-30deg)" }}
        >
          Neon DB
        </div>

        {/* Layer 1: Base Dark Wine Rhomboid (Mem0 Vector Cortex) */}
        <div
          className="absolute top-9 w-24 h-11 rounded-lg border border-slate-700/80 bg-gradient-to-br from-rose-950/40 to-slate-900/80 shadow-[0_0_10px_rgba(0,0,0,0.6)] z-10 flex items-center justify-center text-[9px] font-mono text-slate-300"
          style={{ transform: "perspective(500px) rotateX(55deg) rotateZ(-30deg)" }}
        >
          Mem0 Cortex
        </div>
      </div>

      <div className="w-full flex items-center justify-between text-[9px] font-mono text-slate-400 pt-1 border-t border-slate-800 z-10">
        <span>Substrate: Vectorized</span>
        <span className="text-amber-400">ACTIVE SYNC</span>
      </div>
    </div>
  );
}

// ========================================================
// 6. RIGHT CARD 2: EXECUTION VERIFIER (Checklist & Bars)
// ========================================================
export function ExecutionVerifierCard({
  operations = [],
  className = "",
}: {
  operations?: ToolOperation[];
  className?: string;
}) {
  const activeCount = operations.filter((op) => op.status === "running").length;
  const completedCount = operations.filter((op) => op.status === "completed").length;

  return (
    <div
      className={`core-glass rounded-xl p-3 border border-slate-800/80 flex flex-col space-y-2 ${className}`}
    >
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
        <span className="flex items-center gap-1.5 uppercase font-bold text-slate-200">
          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
          Execution Verifier
        </span>
        <span className="text-[10px] text-amber-400">
          {operations.length > 0 ? `${completedCount}/${operations.length} Done` : "Ready"}
        </span>
      </div>

      {/* Verified Task 1 */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-3.5 w-3.5 rounded-full border border-emerald-400/80 bg-emerald-950/60 flex items-center justify-center text-[9px] text-emerald-300">
              ✓
            </span>
            Memory Ingestion
          </span>
          <span className="text-emerald-400">Verified</span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 w-[100%]" />
        </div>
      </div>

      {/* Verified Task 2 */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-3.5 w-3.5 rounded-full border border-amber-400/80 bg-amber-950/60 flex items-center justify-center text-[9px] text-amber-300">
              {activeCount > 0 ? "..." : "✓"}
            </span>
            Tool Execution
          </span>
          <span className={activeCount > 0 ? "text-amber-400 animate-pulse" : "text-emerald-400"}>
            {activeCount > 0 ? "Executing" : "Synchronized"}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
          <div
            className={`h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400 ${
              activeCount > 0 ? "w-[65%] animate-pulse" : "w-[100%]"
            }`}
          />
        </div>
      </div>
    </div>
  );
}

// ========================================================
// 7. RIGHT CARD 3: PROTOCOL SEQUENCE PIPELINE
// ========================================================
export function ProtocolSequenceCard({
  activeStage = "PERCEIVE",
  className = "",
}: {
  activeStage?: string;
  className?: string;
}) {
  const steps = [
    { code: "PERCEIVE", label: "Acoustic Audio / Text Ingested", icon: "●" },
    { code: "UNDERSTAND", label: "Vector Memory & Intent Synthesized", icon: "▲" },
    { code: "PLAN", label: "Autonomous Tool Matrix Scheduled", icon: "◆" },
    { code: "EXECUTE", label: "HMAC-256 Gate & Dispatched", icon: "■" },
  ];

  return (
    <div
      className={`core-glass rounded-xl p-3 border border-slate-800/80 flex flex-col space-y-2 ${className}`}
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase font-bold tracking-wider">
        <span>Protocol Sequence</span>
        <span className="text-rose-400 font-mono">LIVE FEED</span>
      </div>

      {/* Connected Nodes matching the bottom right of the reference image */}
      <div className="space-y-2 relative pl-2">
        {/* Continuous Connecting Line */}
        <div className="absolute top-2 bottom-2 left-3 w-px bg-slate-800" />

        {steps.map((step, idx) => {
          const isCurrent = step.code === activeStage;
          return (
            <div key={idx} className="relative flex items-center gap-2 text-xs font-mono">
              <span
                className={`z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] transition-all ${
                  isCurrent
                    ? "border border-amber-400 bg-amber-500 text-slate-950 font-bold shadow-[0_0_8px_#F59E0B]"
                    : "border border-rose-500/40 bg-rose-950/60 text-rose-300"
                }`}
              >
                {step.icon}
              </span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className={`text-[10px] font-bold ${
                    isCurrent ? "text-amber-300" : "text-slate-300"
                  }`}
                >
                  {step.code}
                </span>
                <span className="text-[9px] text-slate-500 truncate max-w-[140px]">
                  {step.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
