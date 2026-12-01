"use client";

import { useState } from "react";
import { Mic, Send, Square, Radio, Sparkles, Terminal } from "lucide-react";

interface CommandBarProps {
  input: string;
  setInput: (val: string) => void;
  onSubmit: (text: string) => void;
  isStreaming: boolean;
  onStopStreaming?: () => void;
  voiceMode: "standby" | "active" | "off";
  onToggleVoice: () => void;
  liveTranscript?: string;
  className?: string;
}

const TACTICAL_PROTOCOLS = [
  { label: "Market Intel", cmd: "Analyze technical indicators (SMA-20, RSI-14) for Reliance stock on NSE" },
  { label: "Calendar Orbit", cmd: "What is on my Google Calendar for the upcoming 7 days?" },
  { label: "YouTube Telemetry", cmd: "Provide a 28-day analytical summary of my YouTube channel performance" },
  { label: "Database Ping", cmd: "Test live connectivity and latency with Neon PostgreSQL database" },
];

export function CommandBar({
  input,
  setInput,
  onSubmit,
  isStreaming,
  onStopStreaming,
  voiceMode,
  onToggleVoice,
  liveTranscript,
  className = "",
}: CommandBarProps) {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;
    onSubmit(input.trim());
    setInput("");
  };

  return (
    <div className={`flex flex-col gap-2 max-w-4xl mx-auto w-full ${className}`}>
      {/* Tactical Fast Chips */}
      <div className="flex items-center justify-center gap-1.5 overflow-x-auto pb-1 text-xs font-mono scrollbar-none px-2">
        <span className="flex items-center gap-1 text-[10px] uppercase text-rose-500 font-bold shrink-0">
          <Terminal className="h-3 w-3" />
          Directives:
        </span>
        {TACTICAL_PROTOCOLS.map((chip, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => onSubmit(chip.cmd)}
            disabled={isStreaming}
            className="shrink-0 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1 text-[11px] text-slate-300 hover:border-amber-500/50 hover:bg-amber-950/20 hover:text-amber-200 transition-all disabled:opacity-40"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Cybernetic Curved Console Pill matching the reference image */}
      <form
        onSubmit={handleSubmit}
        className="relative flex items-center gap-2 rounded-full p-1.5 pl-3 pr-2 border-2 border-rose-500/50 bg-gradient-to-r from-[#0C060E] via-[#080B14] to-[#12070E] shadow-[0_0_25px_rgba(225,29,72,0.35),inset_0_0_15px_rgba(245,158,11,0.08)] backdrop-blur-xl transition-all hover:border-amber-500/60"
      >
        {/* Left Glowing Sparkles / Voice Mic Node */}
        <button
          type="button"
          onClick={onToggleVoice}
          className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-all duration-300 ${
            voiceMode === "active"
              ? "bg-rose-600 text-white shadow-[0_0_20px_rgba(225,29,72,0.9)] animate-pulse"
              : voiceMode === "standby"
              ? "border border-amber-500/70 bg-amber-950/50 text-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.4)]"
              : "border border-slate-800 bg-slate-900/80 text-slate-400 hover:border-rose-500/50"
          }`}
          title={
            voiceMode === "active"
              ? "Vision Core Awake · Listening (Click to Standby)"
              : voiceMode === "standby"
              ? "Standby Mode · Listening for 'Wake Up' (Click to Activate)"
              : "Voice Recognition Disabled (Click to Enable)"
          }
        >
          {voiceMode === "active" ? (
            <Mic className="h-4 w-4 animate-bounce" />
          ) : (
            <Sparkles className="h-4 w-4 text-amber-300" />
          )}

          {voiceMode === "active" && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
            </span>
          )}
          {voiceMode === "standby" && (
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-400 animate-pulse" />
            </span>
          )}
        </button>

        {/* Input Text Field & Live Equalizer Waveform in Pill Center */}
        <div className="relative flex-1 flex items-center min-w-0">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isStreaming}
            placeholder={
              voiceMode === "active"
                ? "Core is listening. State your directive or question..."
                : "Enter autonomous directive or say 'Wake Up'..."
            }
            className="w-full bg-transparent px-2 py-1.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none font-sans"
          />

          {/* Active Soundwave / Transcript Pill Display */}
          {voiceMode === "active" && liveTranscript ? (
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-500/40 rounded-full px-2.5 py-0.5 mr-2 shrink-0">
              <Radio className="h-2.5 w-2.5 animate-ping" />
              <span className="truncate max-w-[160px] italic">"{liveTranscript}"</span>
            </div>
          ) : (
            /* Subtle acoustic waveform graphic in center pill */
            <div className="hidden md:flex items-center gap-0.5 px-2 opacity-40 hover:opacity-80 transition-opacity">
              <span className="h-2 w-0.5 rounded-full bg-amber-400" />
              <span className="h-4 w-0.5 rounded-full bg-rose-500 animate-pulse" />
              <span className="h-5 w-0.5 rounded-full bg-amber-300" />
              <span className="h-3 w-0.5 rounded-full bg-rose-400" />
              <span className="h-1.5 w-0.5 rounded-full bg-amber-400" />
            </div>
          )}
        </div>

        {/* Right Glowing Execute Trigger */}
        {isStreaming ? (
          <button
            type="button"
            onClick={onStopStreaming}
            className="flex h-9 items-center gap-1.5 rounded-full border border-rose-500/70 bg-rose-950/80 px-4 text-xs font-mono font-bold text-rose-300 hover:bg-rose-900/80 transition-colors shrink-0 shadow-lg"
          >
            <Square className="h-3 w-3 fill-rose-400" />
            <span>Abort</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500 px-4 text-xs font-semibold text-white shadow-[0_0_15px_rgba(225,29,72,0.6)] hover:from-rose-500 hover:to-amber-400 disabled:opacity-30 disabled:pointer-events-none transition-all duration-200 shrink-0"
          >
            <span className="hidden sm:inline font-mono uppercase tracking-wider">Execute</span>
            <Send className="h-3.5 w-3.5 ml-0.5" />
          </button>
        )}
      </form>
    </div>
  );
}
