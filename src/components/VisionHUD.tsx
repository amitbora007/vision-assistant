"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useChat } from "@ai-sdk/react";
import { lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import {
  Mic,
  ShieldCheck,
  Send,
  Plug,
  TrendingUp,
  Lock,
  Volume2,
  VolumeX,
  Square,
  Sparkles,
  Cpu,
  Radio,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Database,
  Brain,
} from "lucide-react";
import { StockChart } from "@/components/StockChart";
import { MeetingCapture } from "@/components/MeetingCapture";
import { MindStoneCore } from "@/components/MindStoneCore";
import {
  VisionVoiceCommander,
  type VoiceListeningMode,
  type VoiceRecognitionStatus,
} from "@/lib/voice/speech-recognition";
import {
  VisionVoiceSynthesizer,
  getTimeOfDayGreeting,
  getReturnGreeting,
  getWakeAcknowledgment,
  getSleepAcknowledgment,
} from "@/lib/voice/speech-synthesis";

const QUICK_COMMANDS = [
  {
    label: "Analyze YouTube Telemetry",
    command: "Provide a calm, analytical overview of my YouTube channel performance and 28-day metrics.",
    tag: "Data",
  },
  {
    label: "Research NVDA Technicals",
    command: "Run technical research on NVDA with daily candles, SMA-20, and RSI-14 indicators.",
    tag: "Market",
  },
  {
    label: "Calendar Orbit (Next 7 Days)",
    command: "What appointments and schedule events are listed on my Google Calendar for the upcoming week?",
    tag: "Schedule",
  },
  {
    label: "Audit Pending Comment Drafts",
    command: "List all pending YouTube comment replies in Neon awaiting my approval.",
    tag: "HITL",
  },
];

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

export function VisionHUD() {
  const [input, setInput] = useState("");
  const [ticker, setTicker] = useState<string | null>(null);
  const [pinRequired, setPinRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(true);
  const [pinInput, setPinInput] = useState("");

  // Live Connectors Telemetry state
  const [connectors, setConnectors] = useState<ConnectorStatus | null>(null);
  const [isCheckingConnectors, setIsCheckingConnectors] = useState(false);
  const [disconnectingGoogle, setDisconnectingGoogle] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Voice Recognition (Speech-to-Command & Wake-Up) state
  const [voiceMode, setVoiceMode] = useState<VoiceListeningMode>("standby");
  const [voiceStatus, setVoiceStatus] = useState<VoiceRecognitionStatus>("standby");
  const [voiceDetails, setVoiceDetails] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");

  // Vocal Synthesis (Text-to-Speech) state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Lifecycle greeting tracking refs
  const hasGreetedOnMountRef = useRef(false);
  const lastFocusGreetingTimeRef = useRef(0);

  const commanderRef = useRef<VisionVoiceCommander | null>(null);
  const synthesizerRef = useRef<VisionVoiceSynthesizer | null>(null);
  const lastSpokenMessageIdRef = useRef<string | null>(null);
  const [, startTransition] = useTransition();

  const { messages, sendMessage, addToolApprovalResponse, status } = useChat({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const fetchConnectors = async () => {
    try {
      setIsCheckingConnectors(true);
      const res = await fetch("/api/connectors");
      if (res.ok) {
        const data = (await res.json()) as ConnectorStatus;
        setConnectors(data);
      }
    } catch (err) {
      console.warn("Failed to fetch connector telemetry:", err);
    } finally {
      setIsCheckingConnectors(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    if (disconnectingGoogle) return;
    setDisconnectingGoogle(true);
    try {
      const res = await fetch("/api/auth/google/disconnect", { method: "POST" });
      if (res.ok) {
        await fetchConnectors();
        setBannerMessage({ type: "success", text: "Google account successfully unlinked from Vision." });
      }
    } catch (err) {
      console.error("Disconnect failed:", err);
      setBannerMessage({ type: "error", text: "Failed to disconnect Google account." });
    } finally {
      setDisconnectingGoogle(false);
    }
  };

function playSynthezoidChime(type: "wake" | "sleep") {
  if (typeof window === "undefined") return;
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sine";
    if (type === "wake") {
      // Ascending two-tone synthezoid chime (D5 -> A5)
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.12);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } else {
      // Descending sleep tone (A5 -> D5)
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(440, now + 0.16);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  } catch {
    // Graceful audio context fallback
  }
}

  // Initialize Speech Synthesis, Speech Recognition engines, and Connectors
  useEffect(() => {
    synthesizerRef.current = new VisionVoiceSynthesizer((speaking, msgId) => {
      setIsSpeaking(speaking);
      setSpeakingMessageId(msgId ?? null);

      // Deafen microphone while Vision speaks to prevent self-hearing / audio feedback loops
      if (speaking) {
        commanderRef.current?.deafen(true);
      } else {
        setTimeout(() => {
          commanderRef.current?.deafen(false);
        }, 400);
      }
    });

    commanderRef.current = new VisionVoiceCommander({
      onTranscript: (transcript) => {
        setLiveTranscript(transcript);
        setInput(transcript);
      },
      onStatusChange: (newStatus, details) => {
        setVoiceStatus(newStatus);
        if (details) setVoiceDetails(details);
        if (newStatus === "active") {
          setVoiceMode("active");
        } else if (newStatus === "standby") {
          setVoiceMode("standby");
          setLiveTranscript("");
        } else if (newStatus === "idle") {
          setVoiceMode("off");
          setLiveTranscript("");
        }
      },
      onWakeUp: (immediateCommand) => {
        setVoiceMode("active");
        playSynthezoidChime("wake");

        if (immediateCommand) {
          startTransition(() => {
            sendMessage({ text: immediateCommand });
            setInput("");
            setLiveTranscript("");
          });
        } else {
          setBannerMessage({
            type: "success",
            text: "Vision is awake and listening! State your objective or question.",
          });
        }
      },
      onSleep: () => {
        setVoiceMode("standby");
        playSynthezoidChime("sleep");
        setBannerMessage({
          type: "success",
          text: "Vision standing down to passive standby. Say 'wake up' whenever needed.",
        });
      },
      onCommandReady: (command) => {
        if (command.trim()) {
          startTransition(() => {
            sendMessage({ text: command.trim() });
            setInput("");
            setLiveTranscript("");
          });
        }
      },
    });

    // Start passive listening in standby
    commanderRef.current.setMode("standby");

    // Gesture unlock: modern browsers block SpeechRecognition until user interacts with page
    const unlockVoice = () => {
      if (commanderRef.current && commanderRef.current.currentMode === "standby") {
        commanderRef.current.start();
      }
    };
    window.addEventListener("click", unlockVoice, { once: true });
    window.addEventListener("keydown", unlockVoice, { once: true });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => null);
    }

    fetch("/api/auth")
      .then((r) => r.json())
      .then((d) => {
        setPinRequired(Boolean(d.pinRequired));
        setAuthenticated(Boolean(d.authenticated));
      })
      .catch(() => null);

    fetchConnectors();
    const connectorTimer = setInterval(fetchConnectors, 25000);

    // Initial load greeting: only vocalize ONCE per browser session
    const greetingTimer = setTimeout(() => {
      const alreadyGreeted = typeof window !== "undefined" && sessionStorage.getItem("vision_hud_intro_spoken");
      if (!alreadyGreeted && !hasGreetedOnMountRef.current) {
        hasGreetedOnMountRef.current = true;
        if (typeof window !== "undefined") {
          sessionStorage.setItem("vision_hud_intro_spoken", "true");
        }
        const greeting = getTimeOfDayGreeting();
        synthesizerRef.current?.speak(greeting);
        setBannerMessage({ type: "success", text: greeting });
      }
    }, 1200);

    // Return to tab: ensure mic is immediately active, zero annoying monologues
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (commanderRef.current && commanderRef.current.currentMode === "standby") {
          commanderRef.current.start();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const googleParam = url.searchParams.get("google");
      if (googleParam === "connected") {
        fetchConnectors();
        setBannerMessage({
          type: "success",
          text: "Google Workspace successfully linked! YouTube and Calendar tools are now online.",
        });
        url.searchParams.delete("google");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      } else if (googleParam === "error" || googleParam === "token_error") {
        setBannerMessage({
          type: "error",
          text: "Google authorization failed. Ensure your email is added as a Test User in Google Cloud Console.",
        });
        url.searchParams.delete("google");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      }
    }

    return () => {
      clearTimeout(greetingTimer);
      clearInterval(connectorTimer);
      window.removeEventListener("click", unlockVoice);
      window.removeEventListener("keydown", unlockVoice);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", handleVisibilityChange);
      commanderRef.current?.stop();
      synthesizerRef.current?.stop();
    };
  }, [sendMessage]);

  // Automatically vocalize incoming assistant responses when ready
  useEffect(() => {
    if (status === "ready" && messages.length > 0) {
      const lastMsg = messages[messages.length - 1];
      if (lastMsg && lastMsg.role === "assistant" && lastMsg.id !== lastSpokenMessageIdRef.current) {
        lastSpokenMessageIdRef.current = lastMsg.id;

        const fullAssistantText = lastMsg.parts
          .filter((p) => p.type === "text")
          .map((p) => ("text" in p ? p.text : ""))
          .join(" ")
          .trim();

        if (fullAssistantText && synthesizerRef.current && !isMuted) {
          synthesizerRef.current.speak(fullAssistantText, { messageId: lastMsg.id });
        }
      }
    }
  }, [messages, status, isMuted]);

  const toggleSpeechRecognition = () => {
    if (voiceMode === "active") {
      commanderRef.current?.putToSleep();
    } else if (voiceMode === "standby") {
      synthesizerRef.current?.stop();
      commanderRef.current?.wakeUp();
    } else {
      synthesizerRef.current?.stop();
      commanderRef.current?.setMode("standby");
    }
  };

  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    synthesizerRef.current?.setMute(nextMute);
  };

  const stopVocalAudio = () => {
    synthesizerRef.current?.stop();
  };

  const replayMessageSpeech = (text: string, messageId?: string) => {
    if (!text || !synthesizerRef.current) return;
    synthesizerRef.current.speak(text, { messageId });
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pinInput }),
    });
    if (res.ok) setAuthenticated(true);
  };

  if (pinRequired && !authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 bg-[#06080D]">
        <div className="w-full max-w-md vision-glass-glow rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          {/* Decorative Corner Accents */}
          <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-amber-400" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-emerald-400" />

          <div className="flex flex-col items-center text-center space-y-3">
            <div className="h-12 w-12 rounded-full border border-amber-500/50 bg-amber-500/10 flex items-center justify-center animate-mind-stone">
              <Lock className="h-6 w-6 text-amber-400" />
            </div>
            <h1 className="text-xl font-bold tracking-wider text-slate-100 uppercase">Vision Security Protocol</h1>
            <p className="text-xs text-slate-400">
              Identity confirmation required to initialize synthezoid neural interface.
            </p>
          </div>

          <form onSubmit={submitPin} className="mt-6 space-y-4">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Vision Access PIN"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-center tracking-widest text-slate-100 placeholder-slate-600 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400"
              autoFocus
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 py-3 text-sm font-semibold tracking-wide text-white uppercase shadow-lg shadow-emerald-900/40 hover:from-emerald-500 hover:to-teal-400 transition-all duration-300"
            >
              Initialize Neural Sync
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-4 py-5">
      {/* TOP TELEMETRY & TACTICAL BAR */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        {/* Brand & Mind Stone Status */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/40 bg-amber-950/30">
            <div className="h-3.5 w-3.5 rotate-45 rounded-xs bg-amber-400 animate-mind-stone shadow-[0_0_12px_#F59E0B]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-widest text-slate-100 uppercase font-mono">VISION</h1>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-950/50 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                Synthezoid 1.1
              </span>
            </div>
            <p className="text-[10px] text-slate-500 tracking-wider uppercase font-mono">
              Mind Stone Active · HITL HMAC-256
            </p>
          </div>
        </div>

        {/* Action Controls & Telemetry */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Mute / Audio Playback Status */}
          <button
            type="button"
            onClick={toggleMute}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-all ${
              isMuted
                ? "border-rose-900/50 bg-rose-950/30 text-rose-400"
                : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
            }`}
            title={isMuted ? "Audio Muted (Click to Unmute)" : "Vocal Response Active (Click to Mute)"}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-amber-400" />}
            <span className="hidden sm:inline">{isMuted ? "Muted" : "Voice On"}</span>
          </button>

          {/* Stop Audio Button if currently vocalizing */}
          {isSpeaking && (
            <button
              type="button"
              onClick={stopVocalAudio}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-950/40 px-2.5 py-1.5 text-amber-300 animate-pulse"
              title="Stop Vision vocal response"
            >
              <Square className="h-3 w-3 fill-amber-400" />
              <span>Halt Voice</span>
            </button>
          )}

          <MeetingCapture
            onSummary={(summary) =>
              sendMessage({ text: `Save and systematically review these captured meeting notes:\n${summary}` })
            }
          />

          <button
            type="button"
            onClick={() => setTicker(ticker ? null : "NVDA")}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 transition-all ${
              ticker
                ? "border-amber-500/60 bg-amber-950/40 text-amber-300"
                : "border-slate-800 bg-slate-900/50 text-slate-300 hover:bg-slate-800"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5 text-amber-400" />
            <span>{ticker ? "Dismiss Chart" : "Stock Telemetry"}</span>
          </button>

          {/* Dynamic Google Connector Button */}
          {connectors?.google.connected ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/50 bg-emerald-950/40 px-3 py-1.5 text-emerald-300 shadow-[0_0_12px_rgba(0,229,153,0.2)]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-semibold tracking-wide">Google Connected</span>
              <button
                type="button"
                onClick={handleDisconnectGoogle}
                disabled={disconnectingGoogle}
                className="ml-1 text-[10px] uppercase font-mono text-slate-400 hover:text-rose-400 transition-colors border-l border-emerald-800/60 pl-2"
                title="Disconnect Google account from Vision"
              >
                {disconnectingGoogle ? "..." : "Unlink"}
              </button>
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700/50 bg-teal-950/40 px-3 py-1.5 text-teal-300 hover:bg-teal-900/40 hover:border-teal-500 transition-all shadow-[0_0_10px_rgba(20,184,166,0.15)]"
              title="Authorize Google (YouTube & Calendar access)"
            >
              <Plug className="h-3.5 w-3.5 text-teal-400" />
              <span className="hidden sm:inline">Connect Google</span>
            </a>
          )}
        </div>
      </header>

      {/* SUCCESS / ERROR BANNER NOTIFICATIONS */}
      {bannerMessage && (
        <div
          className={`my-3 flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs font-mono transition-all duration-300 ${
            bannerMessage.type === "success"
              ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-300 shadow-[0_0_15px_rgba(0,229,153,0.15)]"
              : "border-rose-800/60 bg-rose-950/40 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.15)]"
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMessage.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 text-rose-400 shrink-0" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-slate-400 hover:text-slate-200 font-bold ml-3 text-sm leading-none"
            title="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      {/* SYNTHEZOID NEURAL CONNECTORS STATUS STRIP */}
      <section
        aria-label="System Connectors Telemetry"
        className="my-3 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3.5 py-2 text-xs font-mono shadow-inner"
      >
        <div className="flex items-center gap-2 text-slate-400">
          <Cpu className="h-3.5 w-3.5 text-amber-400" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Neural Connectors:
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 1. Google Workspace Link */}
          {connectors?.google.connected ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/30 px-2.5 py-1 text-[11px] text-emerald-300"
              title={`Google OAuth Connected (YouTube & Calendar active)${connectors.google.expiresAt ? ` - Expiry: ${new Date(connectors.google.expiresAt).toLocaleTimeString()}` : ""}`}
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-400" />
              </span>
              <CheckCircle2 className="h-3 w-3 text-emerald-400" />
              <span>Google: Connected</span>
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/40 bg-amber-950/30 px-2.5 py-1 text-[11px] text-amber-300 hover:bg-amber-900/40 hover:border-amber-400 transition-colors"
              title="Click to Connect Google (YouTube & Calendar)"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
              <Plug className="h-3 w-3 text-amber-400" />
              <span>Google: Offline (Link)</span>
            </a>
          )}

          {/* 2. Neon PostgreSQL Database */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${
              connectors?.database.connected
                ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-300"
                : "border-rose-900/50 bg-rose-950/30 text-rose-300"
            }`}
            title={
              connectors?.database.connected
                ? `Neon PostgreSQL Connected (${connectors.database.latencyMs ?? "<1000"}ms latency)`
                : "Neon Database Connection Failed"
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectors?.database.connected ? "bg-emerald-400 shadow-[0_0_6px_#10B981]" : "bg-rose-500"
              }`}
            />
            <Database className="h-3 w-3" />
            <span>
              Neon DB:{" "}
              {connectors?.database.connected
                ? `Connected (${connectors.database.latencyMs ?? 0}ms)`
                : "Disconnected"}
            </span>
          </div>

          {/* 3. Mem0 Cognitive Memory Cortex */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${
              connectors?.mem0.connected
                ? "border-teal-500/40 bg-teal-950/30 text-teal-300"
                : "border-slate-800 bg-slate-900/40 text-slate-500"
            }`}
            title={
              connectors?.mem0.connected
                ? "Mem0 Vector Memory Cortex Connected"
                : "MEM0_API_KEY not configured"
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectors?.mem0.connected ? "bg-teal-400 shadow-[0_0_6px_#14B8A6]" : "bg-slate-600"
              }`}
            />
            <Brain className="h-3 w-3" />
            <span>Mem0: {connectors?.mem0.connected ? "Connected" : "Offline"}</span>
          </div>

          {/* 4. Stock Market Telemetry */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${
              connectors?.stocks.connected
                ? "border-amber-500/40 bg-amber-950/30 text-amber-300"
                : "border-slate-800 bg-slate-900/40 text-slate-500"
            }`}
            title={
              connectors?.stocks.connected
                ? `Market Feed Connected (${connectors.stocks.provider})`
                : "Market APIs not configured"
            }
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectors?.stocks.connected ? "bg-amber-400 shadow-[0_0_6px_#F59E0B]" : "bg-slate-600"
              }`}
            />
            <TrendingUp className="h-3 w-3" />
            <span>
              Market:{" "}
              {connectors?.stocks.connected
                ? `Connected (${connectors.stocks.provider})`
                : "Offline"}
            </span>
          </div>

          {/* 5. AI Brain Cluster: Gemini + Groq + OpenRouter Multi-Provider */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${
              connectors?.gemini.connected
                ? "border-purple-500/40 bg-purple-950/30 text-purple-300"
                : "border-rose-900/50 bg-rose-950/30 text-rose-300"
            }`}
            title={`AI Core: ${
              connectors?.gemini.providers
                ? [
                    connectors.gemini.providers.gemini.configured ? "Gemini (Active)" : null,
                    connectors.gemini.providers.groq.configured ? "Groq (Standby)" : null,
                    connectors.gemini.providers.openrouter.configured ? "OpenRouter (Fallback)" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Multi-Model Fallback Engine"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectors?.gemini.connected ? "bg-purple-400 shadow-[0_0_6px_#A855F7]" : "bg-rose-500"
              }`}
            />
            <Sparkles className="h-3 w-3 text-amber-400" />
            <span>
              AI Brain:{" "}
              {connectors?.gemini.providers?.groq.configured && connectors?.gemini.providers?.openrouter.configured
                ? "Gemini · Groq · OpenRouter"
                : connectors?.gemini.providers?.groq.configured
                ? "Gemini + Groq"
                : connectors?.gemini.connected
                ? "Gemini Core"
                : "Offline"}
            </span>
          </div>

          {/* Refresh Telemetry Button */}
          <button
            type="button"
            onClick={fetchConnectors}
            disabled={isCheckingConnectors}
            className="inline-flex items-center gap-1 rounded border border-slate-800 p-1 text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
            title="Refresh Connector Telemetry"
          >
            <RotateCcw
              className={`h-3 w-3 ${isCheckingConnectors ? "animate-spin text-amber-400" : ""}`}
            />
          </button>
        </div>
      </section>

      {/* CENTRAL MIND STONE ENERGY CONDUIT & WAVEFORM */}
      <MindStoneCore
        isListening={voiceMode === "active"}
        isStandby={voiceMode === "standby"}
        isSpeaking={isSpeaking}
        isThinking={status === "streaming"}
        statusText={
          voiceMode === "active"
            ? "Hearing Spoken Command..."
            : isSpeaking
            ? "Synthesizing Vocal Response..."
            : status === "streaming"
            ? "Quantum Reasoning & Tool Inference..."
            : voiceMode === "standby"
            ? "Standby Listening Active · Say 'Wake Up'"
            : null
        }
      />

      {/* LIVE SPEECH TRANSCRIPTION BANNER */}
      {voiceMode === "active" && (
        <div className="vision-glass-glow rounded-xl p-3 mb-2 flex items-center justify-between gap-3 animate-pulse border border-emerald-500/40">
          <div className="flex items-center gap-2 text-xs text-emerald-300 overflow-hidden">
            <Radio className="h-4 w-4 animate-ping text-emerald-400 shrink-0" />
            <span className="font-mono uppercase font-bold shrink-0">Hearing:</span>
            <span className="italic truncate text-slate-200">
              {liveTranscript || "Speak your command clearly (e.g. 'Research Tesla stock' or 'Check my calendar')..."}
            </span>
          </div>
          {liveTranscript && (
            <button
              type="button"
              onClick={() => {
                sendMessage({ text: liveTranscript });
                setInput("");
                setLiveTranscript("");
                commanderRef.current?.putToSleep();
              }}
              className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500 shrink-0"
            >
              Dispatch Now
            </button>
          )}
        </div>
      )}

      {/* ERROR / FEEDBACK ALERT */}
      {voiceStatus === "error" && voiceDetails && (
        <div className="rounded-xl border border-rose-800/60 bg-rose-950/30 px-4 py-2 text-xs text-rose-300 mb-2 flex items-center justify-between">
          <span>{voiceDetails}</span>
          <button
            type="button"
            onClick={() => setVoiceStatus("idle")}
            className="text-rose-400 hover:text-rose-200 font-bold ml-2"
          >
            ×
          </button>
        </div>
      )}

      {/* STOCK CHART PANE */}
      {ticker && (
        <div className="my-2">
          <StockChart symbol={ticker} />
        </div>
      )}

      {/* QUICK COMMANDS MATRIX (WHEN CHAT IS FRESH OR ACCESSIBLE) */}
      {messages.length === 0 && (
        <div className="vision-glass rounded-2xl p-6 my-2 border border-slate-800/80">
          <div className="flex items-center gap-2 text-amber-400 font-mono text-xs uppercase tracking-wider mb-2">
            <Sparkles className="h-4 w-4" />
            <span>Tactical Protocol Suggestions</span>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            I am Vision. You may issue orders by speaking aloud into the microphone or typing below. Every write action
            will pause for cryptographic human approval.
          </p>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {QUICK_COMMANDS.map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => sendMessage({ text: item.command })}
                className="group flex flex-col items-start p-3 rounded-xl border border-slate-800 bg-slate-900/40 hover:border-emerald-500/50 hover:bg-emerald-950/20 text-left transition-all duration-200"
              >
                <div className="flex items-center justify-between w-full mb-1">
                  <span className="text-xs font-semibold text-slate-200 group-hover:text-emerald-300">
                    {item.label}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-slate-700/60 bg-slate-800 text-slate-400 group-hover:border-emerald-500/40 group-hover:text-emerald-400">
                    {item.tag}
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 line-clamp-1">{item.command}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* CHAT MESSAGES STREAM */}
      <main className="my-4 flex-1 space-y-4 overflow-y-auto pr-1">
        {messages.map((m) => {
          const isUser = m.role === "user";
          const assistantText = isUser
            ? ""
            : m.parts
                .filter((p) => p.type === "text")
                .map((p) => ("text" in p ? p.text : ""))
                .join(" ");

          return (
            <div
              key={m.id}
              className={`flex flex-col ${
                isUser ? "ml-auto max-w-2xl items-end" : "mr-auto max-w-3xl items-start"
              }`}
            >
              {/* Message Header / Role Badge */}
              <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] font-mono text-slate-400">
                {isUser ? (
                  <>
                    <span>Commander</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </>
                ) : (
                  <>
                    <div className="h-2 w-2 rotate-45 rounded-xs bg-amber-400 shadow-[0_0_8px_#F59E0B]" />
                    <span className="text-amber-400 font-semibold tracking-wide">Vision</span>
                    {isSpeaking && speakingMessageId === m.id ? (
                      <div className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-950/40 px-2 py-0.5 text-[10px] font-mono text-amber-300 animate-pulse shadow-[0_0_8px_rgba(245,158,11,0.25)]">
                        <span className="flex items-center gap-0.5 h-2.5">
                          <span className="w-0.5 h-2 bg-amber-400 animate-[wave-bounce_0.6s_ease-in-out_infinite]" />
                          <span className="w-0.5 h-2.5 bg-amber-400 animate-[wave-bounce_0.8s_ease-in-out_infinite]" />
                          <span className="w-0.5 h-1.5 bg-amber-400 animate-[wave-bounce_0.5s_ease-in-out_infinite]" />
                          <span className="w-0.5 h-2 bg-amber-400 animate-[wave-bounce_0.7s_ease-in-out_infinite]" />
                        </span>
                        <span>Vocalizing Response</span>
                        <button
                          type="button"
                          onClick={stopVocalAudio}
                          className="ml-1 text-slate-400 hover:text-rose-400 transition-colors"
                          title="Halt Speech"
                        >
                          ✕
                        </button>
                      </div>
                    ) : assistantText ? (
                      <button
                        type="button"
                        onClick={() => replayMessageSpeech(assistantText, m.id)}
                        className="ml-2 inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-amber-300 transition-colors"
                        title="Vocalize this response again"
                      >
                        <RotateCcw className="h-2.5 w-2.5" />
                        <span>Replay Voice</span>
                      </button>
                    ) : null}
                  </>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={`rounded-2xl p-4 text-sm leading-relaxed ${
                  isUser
                    ? "border border-emerald-600/30 bg-gradient-to-br from-emerald-950/60 to-teal-950/40 text-slate-100 shadow-md"
                    : "vision-glass border border-slate-800 text-slate-200 shadow-lg space-y-3"
                }`}
              >
                {m.parts.map((part, idx) => {
                  if (part.type === "text") {
                    return (
                      <p key={idx} className="whitespace-pre-wrap">
                        {part.text}
                      </p>
                    );
                  }

                  // STARK TACTICAL HITL APPROVAL CARD
                  if (
                    part.type.startsWith("tool-") &&
                    "state" in part &&
                    part.state === "approval-requested" &&
                    "approval" in part &&
                    part.approval
                  ) {
                    const approval = part.approval as { id: string };
                    const toolName = part.type.replace("tool-", "");

                    return (
                      <div
                        key={idx}
                        className="vision-amber-glow rounded-xl bg-amber-950/20 p-4 border border-amber-500/40 my-2"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-amber-500/20 pb-2.5">
                          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider font-mono">
                            <ShieldCheck className="h-4 w-4 text-amber-400" />
                            <span>Authorization Required: {toolName}</span>
                          </div>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-mono text-amber-300 border border-amber-500/30">
                            HMAC-256 Gated
                          </span>
                        </div>

                        <div className="mt-3">
                          <p className="text-[11px] font-mono text-slate-400 mb-1">Payload Arguments:</p>
                          <pre className="max-h-48 overflow-x-auto rounded-lg bg-slate-950/80 p-3 text-xs font-mono text-emerald-300 border border-slate-800">
                            {JSON.stringify("input" in part ? part.input : {}, null, 2)}
                          </pre>
                        </div>

                        <div className="mt-4 flex items-center justify-end gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              addToolApprovalResponse({
                                id: approval.id,
                                approved: false,
                                reason: "Action declined by commander",
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/60 px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:border-slate-600 transition-all"
                          >
                            <XCircle className="h-3.5 w-3.5 text-rose-400" />
                            Veto Action
                          </button>

                          <button
                            type="button"
                            onClick={() => addToolApprovalResponse({ id: approval.id, approved: true })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-emerald-950/60 hover:from-emerald-500 hover:to-teal-500 transition-all"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Authorize Execution
                          </button>
                        </div>
                      </div>
                    );
                  }

                  // EXECUTED READ-ONLY TOOLS (Telemetry status)
                  if (
                    part.type.startsWith("tool-") &&
                    "state" in part &&
                    part.state !== "approval-requested"
                  ) {
                    const toolName = part.type.replace("tool-", "");
                    return (
                      <div
                        key={idx}
                        className="my-1.5 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-1.5 text-xs font-mono text-emerald-300"
                      >
                        <Cpu className="h-3.5 w-3.5 text-emerald-400 animate-pulse shrink-0" />
                        <span className="font-semibold text-emerald-400 shrink-0">⚡ Executed Tool:</span>
                        <span className="text-slate-300 truncate">{toolName}</span>
                        {part.state === "output-available" && (
                          <span className="ml-auto text-[10px] text-emerald-400/80 font-mono shrink-0">
                            Completed ✓
                          </span>
                        )}
                      </div>
                    );
                  }

                  return null;
                })}

                {/* THINKING & SYNTHESIZING INDICATOR */}
                {status === "streaming" && !isUser && !assistantText && (
                  <div className="flex items-center gap-2 text-xs font-mono text-amber-400 animate-pulse py-1">
                    <Sparkles className="h-3.5 w-3.5 animate-spin text-amber-400" />
                    <span>Analyzing & synthesizing transmission...</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </main>

      {/* BOTTOM INPUT & VOICE COMMAND CONSOLE */}
      <footer className="border-t border-slate-800/80 pt-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!input.trim()) return;
            synthesizerRef.current?.stop();
            sendMessage({ text: input });
            setInput("");
            setLiveTranscript("");
            commanderRef.current?.putToSleep();
          }}
          className="relative flex items-center gap-2"
        >
          {/* HIGH-TECH VOICE COMMAND BUTTON */}
          <button
            type="button"
            onClick={toggleSpeechRecognition}
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all duration-300 ${
              voiceMode === "active"
                ? "bg-emerald-600 text-white shadow-[0_0_20px_rgba(0,229,153,0.7)] animate-pulse"
                : voiceMode === "standby"
                ? "border border-amber-500/60 bg-amber-950/30 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                : "vision-glass border border-slate-700 text-slate-400 hover:border-slate-600"
            }`}
            title={
              voiceMode === "active"
                ? "Vision is awake! Listening for your command (Click to sleep)"
                : voiceMode === "standby"
                ? "Standby: Listening for 'wake up' (Click to wake immediately)"
                : "Microphone off (Click to enable standby listening)"
            }
          >
            <Mic className={`h-5 w-5 ${voiceMode === "active" ? "animate-bounce" : ""}`} />
            {voiceMode === "active" && (
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
              </span>
            )}
            {voiceMode === "standby" && (
              <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400 animate-pulse" />
              </span>
            )}
          </button>

          {/* INPUT FIELD */}
          <div className="relative flex-1">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                voiceMode === "active"
                  ? "Vision is awake. Speak your command now..."
                  : "Say 'wake up' or type research query..."
              }
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-400 transition-all font-sans"
            />
            {liveTranscript && voiceMode === "active" && (
              <span className="absolute right-3 top-2.5 text-[10px] font-mono uppercase text-emerald-400 animate-pulse">
                Hearing Voice...
              </span>
            )}
          </div>

          {/* SEND COMMAND BUTTON */}
          <button
            type="submit"
            disabled={status === "streaming" || !input.trim()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 px-5 text-sm font-semibold text-white shadow-lg shadow-emerald-950/60 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-40 disabled:pointer-events-none transition-all duration-200"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Dispatch</span>
          </button>
        </form>

        {/* BOTTOM STATUS FOOTER */}
        <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-500 px-1">
          <div className="flex items-center gap-3">
            <span>Protocol: Autonomous Synthezoid</span>
            <span>
              · Voice:{" "}
              {voiceMode === "active"
                ? "Awake (Listening)"
                : voiceMode === "standby"
                ? "Standby (Say 'Wake Up')"
                : "Muted"}
            </span>
          </div>
          <div>
            <span>AI Brain: Gemini · Groq · OpenRouter (Auto-Failover)</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
