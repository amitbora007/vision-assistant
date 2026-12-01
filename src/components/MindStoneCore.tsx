"use client";

import { useMemo } from "react";
import { Sparkles, Radio, Volume2 } from "lucide-react";

interface MindStoneCoreProps {
  isListening: boolean;
  isSpeaking: boolean;
  isThinking: boolean;
  isStandby?: boolean;
  statusText?: string | null;
}

export function MindStoneCore({ isListening, isSpeaking, isThinking, isStandby, statusText }: MindStoneCoreProps) {
  // Generate random heights for equalizer bars based on state
  const bars = useMemo(() => Array.from({ length: 18 }, (_, i) => i), []);

  const stateTheme = useMemo(() => {
    if (isListening) {
      return {
        badge: "Hearing Command",
        badgeColor: "border-emerald-500/50 bg-emerald-950/60 text-emerald-300 shadow-[0_0_15px_rgba(0,229,153,0.3)]",
        glow: "shadow-[0_0_40px_rgba(0,229,153,0.6)] bg-emerald-400",
        ringColor: "border-emerald-500/40",
        barColor: "bg-emerald-400 shadow-[0_0_8px_#00E599]",
        waveAnimation: "animate-[wave-bounce_0.6s_ease-in-out_infinite]",
      };
    }
    if (isSpeaking) {
      return {
        badge: "Vocalizing Transmission",
        badgeColor: "border-amber-500/50 bg-amber-950/60 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.3)]",
        glow: "shadow-[0_0_45px_rgba(245,158,11,0.8)] bg-amber-400",
        ringColor: "border-amber-500/40",
        barColor: "bg-amber-400 shadow-[0_0_8px_#F59E0B]",
        waveAnimation: "animate-[wave-bounce_0.8s_ease-in-out_infinite]",
      };
    }
    if (isThinking) {
      return {
        badge: "Quantum Computation",
        badgeColor: "border-teal-500/50 bg-teal-950/60 text-teal-300 shadow-[0_0_15px_rgba(13,148,136,0.3)]",
        glow: "shadow-[0_0_35px_rgba(13,148,136,0.6)] bg-teal-400",
        ringColor: "border-teal-500/30",
        barColor: "bg-teal-400 shadow-[0_0_8px_#0D9488]",
        waveAnimation: "animate-[wave-bounce_1.4s_ease-in-out_infinite]",
      };
    }
    if (isStandby) {
      return {
        badge: "Standby Monitor · Say 'Wake Up'",
        badgeColor: "border-amber-500/40 bg-amber-950/40 text-amber-300/90 shadow-[0_0_12px_rgba(245,158,11,0.2)]",
        glow: "shadow-[0_0_28px_rgba(245,158,11,0.5)] bg-amber-400",
        ringColor: "border-amber-500/30 animate-pulse",
        barColor: "bg-amber-500/60 shadow-[0_0_4px_#F59E0B]",
        waveAnimation: "animate-[wave-bounce_2.2s_ease-in-out_infinite]",
      };
    }
    return {
      badge: "Mind Stone Conduit Active",
      badgeColor: "border-slate-800 bg-slate-900/60 text-slate-400",
      glow: "shadow-[0_0_25px_rgba(245,158,11,0.4)] bg-amber-500",
      ringColor: "border-slate-800",
      barColor: "bg-slate-700",
      waveAnimation: "",
    };
  }, [isListening, isSpeaking, isThinking, isStandby]);

  return (
    <div className="relative mx-auto my-3 flex flex-col items-center justify-center">
      {/* Central Gem & Orbital Rings */}
      <div className="relative flex h-24 w-24 items-center justify-center">
        {/* Outer Orbital Ring */}
        <div
          className={`absolute h-24 w-24 rounded-full border border-dashed ${stateTheme.ringColor} animate-neural-orbit`}
        />
        {/* Secondary Reverse Ring */}
        <div
          className={`absolute h-18 w-18 rounded-full border border-dotted ${stateTheme.ringColor} animate-neural-orbit-reverse opacity-70`}
        />

        {/* Mind Stone Rhombus / Gem Core */}
        <div className="relative flex h-10 w-10 items-center justify-center">
          <div
            className={`h-7 w-7 rotate-45 rounded-sm transition-all duration-500 ${stateTheme.glow} animate-mind-stone`}
          >
            {/* Inner crystalline refraction */}
            <div className="absolute inset-1 rounded-sm bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-600 opacity-90" />
          </div>
        </div>
      </div>

      {/* Acoustic Frequency Waveform */}
      <div className="mt-1 flex items-center justify-center gap-1 h-7">
        {bars.map((i) => {
          const delay = (i * 0.06).toFixed(2);
          const initialHeight = isListening || isSpeaking ? "h-4" : "h-1.5";
          return (
            <span
              key={i}
              style={{ animationDelay: `${delay}s` }}
              className={`w-1 rounded-full transition-all duration-300 ${initialHeight} ${stateTheme.barColor} ${
                isListening || isSpeaking || isThinking ? stateTheme.waveAnimation : "opacity-40"
              }`}
            />
          );
        })}
      </div>

      {/* State Badge & Details */}
      <div className="mt-2 flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-medium tracking-wide uppercase transition-all duration-300 ${stateTheme.badgeColor}`}
        >
          {isListening ? (
            <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
          ) : isSpeaking ? (
            <Volume2 className="h-3 w-3 animate-bounce text-amber-400" />
          ) : (
            <Sparkles className="h-3 w-3 text-amber-400" />
          )}
          {statusText || stateTheme.badge}
        </span>
      </div>
    </div>
  );
}
