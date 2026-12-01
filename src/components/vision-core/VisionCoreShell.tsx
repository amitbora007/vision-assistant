"use client";

import { useEffect, useRef, useState, useTransition, useMemo } from "react";
import { useChat } from "@ai-sdk/react";
import { lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import {
  Volume2,
  VolumeX,
  Square,
  TrendingUp,
  Cpu,
  Plug,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Lock,
  RotateCcw,
  Sparkles,
  Layers,
  Activity,
  Brain,
  Radio,
  Terminal,
  Home,
  Database,
  Code2,
  MessageSquare,
} from "lucide-react";
import { CyberneticOrbitalCore } from "./CyberneticOrbitalCore";
import {
  TelemetryWaveformCard,
  RadialDonutGauge,
  DecisionTreeCard,
  MultiBarStatusCard,
  HolographicStackCard,
  ExecutionVerifierCard,
  ProtocolSequenceCard,
} from "./CockpitTelemetryCards";
import { AICore } from "./AICore";
import { CommandBar } from "./CommandBar";
import { OperationTimeline } from "./OperationTimeline";
import { OperationCard } from "./OperationCard";
import { ToolNetwork } from "./ToolNetwork";
import { ActivityStream } from "./ActivityStream";
import { SystemStatusPanel } from "./SystemStatusPanel";
import { MemoryCortexPanel } from "./MemoryCortexPanel";
import { StockChart } from "@/components/StockChart";
import { MeetingCapture } from "@/components/MeetingCapture";
import {
  VisionVoiceCommander,
  type VoiceListeningMode,
  type VoiceRecognitionStatus,
} from "@/lib/voice/speech-recognition";
import {
  VisionVoiceSynthesizer,
  getTimeOfDayGreeting,
  getReturnGreeting,
} from "@/lib/voice/speech-synthesis";
import {
  deriveAICoreState,
  extractToolOperations,
  formatLocalTime,
  type ActivityEvent,
  type ToolOperation,
} from "@/lib/vision-core/event-adapter";

type ViewTab = "cockpit" | "console" | "tools" | "telemetry" | "memory" | "market";

function getGoogleOAuthErrorMessage(kind: string, reason: string | null): string {
  if (kind === "token_error") {
    if (reason === "invalid_client") {
      return "Google OAuth token exchange failed (invalid_client): GOOGLE_CLIENT_SECRET in .env is invalid or rotated. Update it from Google Cloud Console.";
    }
    if (reason === "redirect_uri_mismatch") {
      return "Google OAuth token exchange failed (redirect_uri_mismatch): verify NEXT_PUBLIC_APP_URL matches your Authorized Redirect URI in Google Cloud Console.";
    }
    return reason
      ? `Google OAuth token exchange failed (${reason}). Check server logs and Google Cloud Console OAuth credentials.`
      : "Google OAuth token exchange failed. Check server logs and Google Cloud Console OAuth credentials.";
  }

  if (reason === "missing_oauth_credentials") {
    return "Google OAuth credentials (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) are missing in .env.";
  }

  return "Google authorization failed. Ensure email is added as a Test User in Google Cloud Console.";
}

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

export function VisionCoreShell() {
  const [activeTab, setActiveTab] = useState<ViewTab>("cockpit");
  const [input, setInput] = useState("");
  const [ticker, setTicker] = useState<string | null>("NVDA");
  const [pinRequired, setPinRequired] = useState(false);
  const [authenticated, setAuthenticated] = useState(true);
  const [pinInput, setPinInput] = useState("");

  // Live Connectors Telemetry
  const [connectors, setConnectors] = useState<ConnectorStatus | null>(null);
  const [isCheckingConnectors, setIsCheckingConnectors] = useState(false);
  const [disconnectingGoogle, setDisconnectingGoogle] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    type: "success" | "error" | "warning" | "info";
    text: string;
  } | null>(null);

  // Voice Recognition (Speech-to-Command & Wake-Up)
  const [voiceMode, setVoiceMode] = useState<VoiceListeningMode>("standby");
  const [voiceStatus, setVoiceStatus] = useState<VoiceRecognitionStatus>("standby");
  const [voiceDetails, setVoiceDetails] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState("");

  // Vocal Synthesis (Text-to-Speech)
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);

  // Activity Stream events log
  const [activityEvents, setActivityEvents] = useState<ActivityEvent[]>([]);

  useEffect(() => {
    setActivityEvents([
      {
        id: "ev-init",
        time: formatLocalTime(),
        category: "system",
        title: "Vision Core Initialized",
        details: "Multi-provider AI router and neural matrix online",
        status: "success",
      },
    ]);
  }, []);

  const addActivityEvent = (
    category: ActivityEvent["category"],
    title: string,
    details?: string,
    status?: ActivityEvent["status"]
  ) => {
    setActivityEvents((prev) => [
      ...prev.slice(-49), // Keep latest 50 events
      {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: formatLocalTime(),
        category,
        title,
        details,
        status: status ?? "info",
      },
    ]);
  };

  // Lifecycle greeting tracking refs
  const hasGreetedOnMountRef = useRef(false);
  const lastFocusGreetingTimeRef = useRef(Date.now());

  const commanderRef = useRef<VisionVoiceCommander | null>(null);
  const synthesizerRef = useRef<VisionVoiceSynthesizer | null>(null);
  const lastSpokenMessageIdRef = useRef<string | null>(null);
  const [, startTransition] = useTransition();

  const { messages, sendMessage, addToolApprovalResponse, status, stop } = useChat({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  // Extract all operations from real messages
  const operations = useMemo(() => extractToolOperations(messages), [messages]);
  const activeRunningTool = operations.find((op) => op.status === "running")?.toolName ?? null;
  const hasActiveApproval = operations.some((op) => op.status === "approval-requested");

  // Derive Central AI Core State
  const coreState = deriveAICoreState({
    chatStatus: status,
    hasActiveToolApproval: hasActiveApproval,
    isToolRunning: Boolean(activeRunningTool),
    voiceMode,
    isSpeaking,
    hasError: status === "error" || voiceStatus === "error",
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
        setBannerMessage({ type: "success", text: "Google account successfully unlinked from Vision Core." });
        addActivityEvent("system", "Google Workspace Unlinked", "OAuth tokens purged from Neon DB", "warning");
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
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") ctx.resume().catch(() => null);

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const now = ctx.currentTime;

      if (type === "wake") {
        // Ascending two-tone chime (D5 -> A5)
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
      // Graceful fallback
    }
  }

  // Initialize Speech Synthesis, Speech Recognition, and Connectors
  useEffect(() => {
    synthesizerRef.current = new VisionVoiceSynthesizer((speaking, msgId, estimatedDurationMs) => {
      setIsSpeaking(speaking);
      setSpeakingMessageId(msgId ?? null);

      if (speaking) {
        commanderRef.current?.deafen(true, (estimatedDurationMs ?? 30000) + 3000);
        addActivityEvent("voice", "Vocalizing Transmission", "Acoustic audio stream started", "info");
      } else {
        commanderRef.current?.deafen(false);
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
        addActivityEvent("voice", "Wake Trigger Detected", "Vision Core engaged to active listening", "success");

        if (immediateCommand) {
          setLiveTranscript(immediateCommand);
          setInput(immediateCommand);
        } else {
          setBannerMessage({
            type: "success",
            text: "Vision Core is awake and listening! State your objective or question.",
          });
        }
      },
      onSleep: () => {
        setVoiceMode("standby");
        playSynthezoidChime("sleep");
        addActivityEvent("voice", "Standby Mode Engaged", "Microphone listening for 'Wake Up'", "info");
      },
      onCommandReady: (command) => {
        if (command.trim()) {
          startTransition(() => {
            handleDispatch(command.trim());
          });
        }
      },
    });

    // Start passive listening
    commanderRef.current.setMode("standby");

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

    // Ensure default user profile exists in Neon user_profiles table
    fetch("/api/profile").catch(() => null);

    fetchConnectors();
    const connectorTimer = setInterval(fetchConnectors, 25000);

    // Initial load greeting: only vocalize ONCE per browser session
    const greetingTimer = setTimeout(() => {
      const alreadyGreeted = typeof window !== "undefined" && sessionStorage.getItem("vision_core_intro_spoken");
      if (!alreadyGreeted && !hasGreetedOnMountRef.current) {
        hasGreetedOnMountRef.current = true;
        if (typeof window !== "undefined") {
          sessionStorage.setItem("vision_core_intro_spoken", "true");
        }
        const greeting = getTimeOfDayGreeting("Creator");
        commanderRef.current?.recordSpokenOutput(greeting);
        synthesizerRef.current?.speak(greeting);
        setBannerMessage({ type: "success", text: greeting });
        addActivityEvent("voice", "Initialization Greeting Vocalized", greeting, "info");
      }
    }, 1200);

    // Return to tab: ensure mic is active when standby (without disrupting active TTS lock)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        if (commanderRef.current && commanderRef.current.currentMode === "standby") {
          commanderRef.current.start();
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", handleVisibilityChange);

    // Google OAuth query parameter check
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      const googleParam = url.searchParams.get("google");
      if (googleParam === "connected") {
        fetchConnectors();
        setBannerMessage({
          type: "success",
          text: "Google Workspace successfully linked! YouTube and Calendar tools are now online.",
        });
        addActivityEvent("system", "Google Workspace Connected", "OAuth token successfully stored in Neon", "success");
        url.searchParams.delete("google");
        window.history.replaceState({}, "", url.pathname + (url.search ? url.search : ""));
      } else if (googleParam === "error" || googleParam === "token_error") {
        const reason = url.searchParams.get("reason");
        const errorText = getGoogleOAuthErrorMessage(googleParam, reason);
        setBannerMessage({
          type: "error",
          text: errorText,
        });
        addActivityEvent("system", "Google Auth Error", errorText, "error");
        url.searchParams.delete("google");
        url.searchParams.delete("reason");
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

  // Vocalize assistant responses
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
          commanderRef.current?.recordSpokenOutput(fullAssistantText);
          synthesizerRef.current.speak(fullAssistantText, { messageId: lastMsg.id });
        }
      }
    }
  }, [messages, status, isMuted]);

  const handleDispatch = (commandText: string) => {
    if (!commandText.trim()) return;
    synthesizerRef.current?.stop();
    commanderRef.current?.deafen(false);
    addActivityEvent("user", "Directive Ingested", commandText.trim(), "info");
    sendMessage({ text: commandText.trim() });
    setInput("");
    setLiveTranscript("");
    commanderRef.current?.putToSleep();
  };

  const toggleSpeechRecognition = () => {
    synthesizerRef.current?.stop();
    commanderRef.current?.deafen(false);

    if (voiceMode === "active") {
      commanderRef.current?.putToSleep();
    } else {
      commanderRef.current?.wakeUp();
    }
  };

  const toggleMute = () => {
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    synthesizerRef.current?.setMute(nextMute);
  };

  const stopVocalAudio = () => {
    synthesizerRef.current?.stop();
    commanderRef.current?.deafen(false);
  };

  const handleApprovalDecision = (
    op: ToolOperation,
    approvalId: string,
    approved: boolean
  ) => {
    const reason = approved ? undefined : "Declined by commander";
    addToolApprovalResponse(
      approved
        ? { id: approvalId, approved: true }
        : { id: approvalId, approved: false, reason }
    );
    addActivityEvent(
      "tool",
      `${approved ? "Approved" : "Vetoed"} ${op.displayName}`,
      approved ? "Execution authorized by user" : "Action aborted by user",
      approved ? "success" : "warning"
    );
    fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        approvalId,
        toolName: op.toolName,
        arguments: op.args ?? {},
        decision: approved ? "approved" : "vetoed",
        reason: reason ?? null,
      }),
      keepalive: true,
    }).catch(() => null);
  };

  const replayMessageSpeech = (text: string, messageId?: string) => {
    if (!text || !synthesizerRef.current) return;
    commanderRef.current?.recordSpokenOutput(text);
    synthesizerRef.current.speak(text, { messageId });
  };

  const submitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin: pinInput }),
    });
    if (res.ok) {
      setAuthenticated(true);
      fetch("/api/profile").catch(() => null);
      addActivityEvent("system", "PIN Verification Succeeded", "Neural sync authorized", "success");
    }
  };

  // Lock Screen
  if (pinRequired && !authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 bg-[#04060A]">
        <div className="w-full max-w-md core-glass-crimson rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-8 h-8 border-t-2 border-l-2 border-rose-500" />
          <div className="absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 border-amber-500" />

          <div className="flex flex-col items-center text-center space-y-3">
            <div className="h-12 w-12 rounded-full border border-rose-500/50 bg-rose-500/10 flex items-center justify-center animate-core-pulse">
              <Lock className="h-6 w-6 text-rose-400" />
            </div>
            <h1 className="text-xl font-bold tracking-wider text-slate-100 uppercase font-mono">
              Vision Core Access
            </h1>
            <p className="text-xs text-slate-400 font-mono">
              Identity confirmation required to synchronize neural OS.
            </p>
          </div>

          <form onSubmit={submitPin} className="mt-6 space-y-4">
            <input
              type="password"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="Enter Vision Access PIN"
              className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-4 py-3 text-sm text-center tracking-widest text-slate-100 placeholder-slate-600 focus:border-rose-500 focus:outline-none focus:ring-1 focus:ring-rose-500 font-mono"
              autoFocus
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 py-3 text-sm font-semibold tracking-wide text-white uppercase font-mono shadow-lg hover:from-rose-500 hover:to-amber-500 transition-all duration-300"
            >
              Authenticate Core
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-3 sm:px-6 py-4">
      {/* MASTER TOP TELEMETRY & COMMAND HEADER */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        {/* Brand & Central Identity */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-950/40">
            <div className="h-3.5 w-3.5 rotate-45 rounded-xs bg-rose-500 shadow-[0_0_12px_#E11D48] animate-core-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-widest text-slate-100 uppercase font-mono">
                VISION CORE
              </h1>
              <span className="rounded-full border border-rose-500/40 bg-rose-950/50 px-2 py-0.5 text-[9px] font-mono uppercase tracking-wider text-rose-300">
                OS 2.0
              </span>
            </div>
            <p className="text-[10px] text-slate-500 tracking-wider uppercase font-mono">
              Autonomous Intelligence · HMAC-256 Gated
            </p>
          </div>
        </div>

        {/* Global Action Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Audio Mute / Unmute */}
          <button
            type="button"
            onClick={toggleMute}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 transition-all ${
              isMuted
                ? "border-rose-900/50 bg-rose-950/40 text-rose-400"
                : "border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-700"
            }`}
            title={isMuted ? "Acoustic Audio Muted (Click to Unmute)" : "Vocal Synthesis Active (Click to Mute)"}
          >
            {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5 text-amber-400" />}
            <span className="hidden sm:inline font-mono">{isMuted ? "Muted" : "Voice On"}</span>
          </button>

          {/* Halt Speech Button */}
          {isSpeaking && (
            <button
              type="button"
              onClick={stopVocalAudio}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/60 px-2.5 py-1.5 text-rose-200 animate-pulse font-mono"
            >
              <Square className="h-3 w-3 fill-rose-400" />
              <span>Halt Speech</span>
            </button>
          )}

          {/* Meeting Tab Note-Taker */}
          <MeetingCapture
            onSummary={(summary) =>
              handleDispatch(`Save and review these captured meeting notes:\n${summary}`)
            }
            onNotification={(notice) => {
              setBannerMessage(notice);
              addActivityEvent(
                "system",
                notice.type === "error"
                  ? "Meeting Capture Error"
                  : notice.type === "warning"
                  ? "Meeting Capture Notification"
                  : "Meeting Capture Event",
                notice.text,
                notice.type === "error" ? "error" : notice.type === "warning" ? "warning" : "info"
              );
            }}
          />

          {/* Google Connector Status Pill */}
          {connectors?.google.connected ? (
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-emerald-300 text-[11px] font-mono shadow-[0_0_10px_rgba(16,185,129,0.2)]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>Google Linked</span>
              <button
                type="button"
                onClick={handleDisconnectGoogle}
                disabled={disconnectingGoogle}
                className="ml-1 text-[9px] uppercase font-mono text-slate-400 hover:text-rose-400 transition-colors border-l border-emerald-800/60 pl-1.5"
                title="Disconnect Google account"
              >
                {disconnectingGoogle ? "..." : "✕"}
              </button>
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-950/30 px-2.5 py-1 text-amber-300 text-[11px] font-mono hover:bg-amber-900/30 transition-all"
            >
              <Plug className="h-3.5 w-3.5 text-amber-400" />
              <span className="hidden sm:inline">Connect Google</span>
            </a>
          )}
        </div>
      </header>

      {/* NOTIFICATION TRANSMISSION BANNER */}
      {bannerMessage && (
        <div
          className={`my-2 flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs font-mono transition-all animate-in fade-in duration-200 ${
            bannerMessage.type === "success"
              ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-300"
              : bannerMessage.type === "warning"
              ? "border-amber-500/50 bg-amber-950/40 text-amber-300"
              : bannerMessage.type === "info"
              ? "border-cyan-500/50 bg-cyan-950/40 text-cyan-300"
              : "border-rose-800/60 bg-rose-950/40 text-rose-300"
          }`}
        >
          <div className="flex items-center gap-2">
            {bannerMessage.type === "success" ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            ) : bannerMessage.type === "warning" ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
            )}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="text-slate-400 hover:text-slate-200 font-bold ml-2 text-sm leading-none"
          >
            ×
          </button>
        </div>
      )}

      {/* MASTER NAVIGATION RAIL / VIEW MODES */}
      <nav
        aria-label="Vision Core View Modes"
        className="my-3 flex items-center gap-1 border-b border-slate-800/80 pb-2 text-xs font-mono overflow-x-auto scrollbar-none"
      >
        <button
          type="button"
          onClick={() => setActiveTab("cockpit")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "cockpit"
              ? "border border-rose-500 bg-rose-950/60 text-white shadow-[0_0_15px_rgba(225,29,72,0.4)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <Home className="h-3.5 w-3.5 text-rose-400" />
          <span>COCKPIT HUD</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("console")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "console"
              ? "border border-rose-500/60 bg-rose-950/40 text-rose-200 shadow-[0_0_12px_rgba(225,29,72,0.25)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span>COMMAND CONSOLE</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tools")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "tools"
              ? "border border-rose-500/60 bg-rose-950/40 text-rose-200 shadow-[0_0_12px_rgba(225,29,72,0.25)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          <span>TOOL MATRIX</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("market")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "market"
              ? "border border-amber-500/60 bg-amber-950/40 text-amber-200 shadow-[0_0_12px_rgba(245,158,11,0.25)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span>MARKET INTEL</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("telemetry")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "telemetry"
              ? "border border-rose-500/60 bg-rose-950/40 text-rose-200 shadow-[0_0_12px_rgba(225,29,72,0.25)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>SYSTEM TELEMETRY</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("memory")}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
            activeTab === "memory"
              ? "border border-cyan-500/60 bg-cyan-950/40 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.25)] font-bold"
              : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
          }`}
        >
          <Brain className="h-3.5 w-3.5" />
          <span>MEMORY CORTEX</span>
        </button>
      </nav>

      {/* MASTER COCKPIT / VIEWPORT CONTAINER WITH LEFT TACTICAL DOCK */}
      <div className="flex flex-1 gap-3 my-1">
        {/* Left Vertical Icon Dock Rail matching reference image */}
        <aside className="hidden xl:flex flex-col items-center gap-2 rounded-2xl border border-slate-800/80 bg-[#070B14]/80 p-2 shadow-2xl backdrop-blur-md self-start shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab("cockpit")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "cockpit"
                ? "border border-rose-500 bg-rose-600 text-white shadow-[0_0_15px_rgba(225,29,72,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="Cockpit HUD Monitor"
          >
            <Home className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("tools")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "tools"
                ? "border border-rose-500 bg-rose-600 text-white shadow-[0_0_15px_rgba(225,29,72,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="Tool Network Matrix"
          >
            <Cpu className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("market")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "market"
                ? "border border-amber-500 bg-amber-600 text-white shadow-[0_0_15px_rgba(245,158,11,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="Market Intelligence & Candlestick Feed"
          >
            <TrendingUp className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("memory")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "memory"
                ? "border border-cyan-500 bg-cyan-600 text-white shadow-[0_0_15px_rgba(6,182,212,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="Mem0 Vector Cortex & Profiles"
          >
            <Brain className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("telemetry")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "telemetry"
                ? "border border-rose-500 bg-rose-600 text-white shadow-[0_0_15px_rgba(225,29,72,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="System Telemetry & Multi-Provider Cascade"
          >
            <Sparkles className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("console")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all ${
              activeTab === "console"
                ? "border border-rose-500 bg-rose-600 text-white shadow-[0_0_15px_rgba(225,29,72,0.6)]"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60"
            }`}
            title="Full Directive Console"
          >
            <Terminal className="h-4 w-4" />
          </button>
        </aside>

        {/* Viewport Dynamic Content */}
        <div className="flex-1 min-w-0">
          {/* ======================================================== */}
          {/* VIEW 0: COCKPIT HUD (MATCHING REFERENCE IMAGE)           */}
          {/* ======================================================== */}
          {activeTab === "cockpit" && (
            <div className="space-y-3">
              {/* Top Pipeline Flow Bar */}
              <OperationTimeline
                coreState={coreState}
                activeToolName={activeRunningTool}
                hasApprovalGated={hasActiveApproval}
              />

              {/* Cockpit 3-Column Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
                {/* 1. LEFT COCKPIT COLUMN: Telemetry & Decision Tree (3 cols) */}
                <div className="lg:col-span-3 flex flex-col space-y-3">
                  <TelemetryWaveformCard
                    active={isSpeaking || voiceMode === "active" || status === "streaming"}
                  />
                  <RadialDonutGauge
                    percentage={connectors?.mem0.connected ? 78 : 42}
                    label="Context Cortex"
                  />
                  <DecisionTreeCard />
                  <MultiBarStatusCard
                    latencyMs={connectors?.database.latencyMs ?? 68}
                    groqStatus={connectors?.gemini?.providers?.groq.configured ? "Ready" : "Standby"}
                    dbConnected={Boolean(connectors?.database.connected)}
                    geminiModel={connectors?.gemini?.providers?.gemini.model}
                    groqModel={connectors?.gemini?.providers?.groq.model}
                  />
                </div>

                {/* 2. CENTER STAGE: 3D Orbital Platform with Glowing Mind Stone (6 cols) */}
                <div className="lg:col-span-6 flex flex-col space-y-3">
                  {/* Cybernetic Orbital Ring Stage matching reference image */}
                  <div className="core-glass rounded-2xl border border-rose-500/30 p-2 shadow-2xl relative overflow-hidden bg-gradient-to-b from-[#090C16] via-[#05070E] to-[#0D0814]">
                    <CyberneticOrbitalCore
                      state={coreState}
                      statusText={
                        voiceMode === "active"
                          ? "Acoustic Command Reception Engaged"
                          : isSpeaking
                          ? "Acoustic Vocalization & Transmission"
                          : status === "streaming"
                          ? activeRunningTool
                            ? `Executing Tool: ${activeRunningTool}`
                            : "Neural Cognition & Model Inference..."
                          : voiceMode === "standby"
                          ? "Autonomous Standby · Say 'Wake Up'"
                          : null
                      }
                      subTitle={
                        connectors?.gemini?.providers?.gemini?.configured
                          ? `Model: ${connectors.gemini.providers.gemini.model} · Cascade: Groq + OpenRouter`
                          : null
                      }
                      audioActive={isSpeaking || voiceMode === "active"}
                      onSelectNode={(node) => {
                        if (node === "chat") setActiveTab("console");
                        else if (node === "tools") setActiveTab("tools");
                        else if (node === "intel") setActiveTab("telemetry");
                        else if (node === "stack") setActiveTab("memory");
                        else if (node === "execute") {
                          toggleSpeechRecognition();
                        }
                      }}
                    />
                  </div>

                  {/* Active Tool Operations with HMAC-256 HITL Authorize/Veto Buttons */}
                  {operations.length > 0 ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1">
                        <span className="uppercase font-bold tracking-wider text-rose-400 flex items-center gap-1.5">
                          <Cpu className="h-3.5 w-3.5" />
                          Active Operations ({operations.length}):
                        </span>
                      </div>
                      {operations.slice(-2).map((op) => (
                        <OperationCard
                          key={op.id}
                          operation={op}
                          onApprove={(id) => handleApprovalDecision(op, id, true)}
                          onVeto={(id) => handleApprovalDecision(op, id, false)}
                        />
                      ))}
                    </div>
                  ) : (
                    /* Latest Transmission Preview */
                    messages.length > 0 && (
                      <div className="core-glass rounded-xl p-3 border border-slate-800 text-xs font-mono flex items-center justify-between gap-2 shadow-lg">
                        <div className="flex items-center gap-2 truncate">
                          <span className="text-rose-400 font-bold shrink-0 uppercase tracking-wide">
                            Transmission:
                          </span>
                          <span className="text-slate-300 truncate">
                            {messages[messages.length - 1]?.parts
                              ?.filter((p) => p.type === "text")
                              ?.map((p) => ("text" in p ? p.text : ""))
                              ?.join(" ") || "Directive processed."}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab("console")}
                          className="text-[10px] text-amber-300 hover:text-amber-200 font-bold uppercase shrink-0 border border-amber-500/50 rounded-lg px-2.5 py-1 bg-amber-950/40 transition-colors"
                        >
                          Console →
                        </button>
                      </div>
                    )
                  )}
                </div>

                {/* 3. RIGHT COCKPIT COLUMN: Holographic Stack, Verifier & Sequence (3 cols) */}
                <div className="lg:col-span-3 flex flex-col space-y-3">
                  <HolographicStackCard />
                  <ExecutionVerifierCard operations={operations} />
                  <ProtocolSequenceCard
                    activeStage={
                      status === "streaming"
                        ? activeRunningTool
                          ? "EXECUTE"
                          : "PLAN"
                        : voiceMode === "active"
                        ? "PERCEIVE"
                        : isSpeaking
                        ? "RESPOND"
                        : "UNDERSTAND"
                    }
                  />
                  <ActivityStream events={activityEvents} className="flex-1 max-h-[220px]" />
                </div>
              </div>
            </div>
          )}

          {/* VIEW 1: FULL COMMAND CONSOLE */}
          {activeTab === "console" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Main Stream: Conversation & Cards (8 cols) */}
            <div className="lg:col-span-8 flex flex-col space-y-3">
              {/* Active Tool Operations (if any in progress or approval requested) */}
              {operations.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1">
                    <span className="uppercase font-bold tracking-wider text-rose-400 flex items-center gap-1.5">
                      <Cpu className="h-3.5 w-3.5" />
                      Active Operations ({operations.length}):
                    </span>
                  </div>
                  {operations.slice(-3).map((op) => (
                    <OperationCard
                      key={op.id}
                      operation={op}
                      onApprove={(id) => handleApprovalDecision(op, id, true)}
                      onVeto={(id) => handleApprovalDecision(op, id, false)}
                    />
                  ))}
                </div>
              )}

              {/* Chat Message Stream */}
              <div className="core-glass rounded-2xl p-4 border border-slate-800/80 flex-1 min-h-[300px] max-h-[500px] overflow-y-auto space-y-4">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-8 text-center text-slate-400 space-y-2">
                    <Terminal className="h-8 w-8 text-rose-500/60" />
                    <p className="text-sm font-mono text-slate-300">
                      Vision Core Operating System Initialized
                    </p>
                    <p className="text-xs text-slate-500 max-w-md">
                      Speak your command aloud (e.g. <em>"Wake up, research Reliance stock"</em>) or execute a directive below.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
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
                        <div className="mb-1 flex items-center gap-1.5 px-1 text-[10px] font-mono text-slate-400">
                          {isUser ? (
                            <>
                              <span>Commander</span>
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                            </>
                          ) : (
                            <>
                              <div className="h-2 w-2 rotate-45 rounded-xs bg-rose-500 shadow-[0_0_8px_#E11D48]" />
                              <span className="text-rose-400 font-semibold tracking-wide">Vision Core</span>
                              {isSpeaking && speakingMessageId === m.id ? (
                                <div className="ml-2 inline-flex items-center gap-1.5 rounded-full border border-rose-500/50 bg-rose-950/40 px-2 py-0.5 text-[10px] font-mono text-rose-300 animate-pulse">
                                  <span>Vocalizing</span>
                                  <button
                                    type="button"
                                    onClick={stopVocalAudio}
                                    className="ml-1 text-slate-400 hover:text-rose-400"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : assistantText ? (
                                <button
                                  type="button"
                                  onClick={() => replayMessageSpeech(assistantText, m.id)}
                                  className="ml-2 inline-flex items-center gap-1 text-[10px] text-slate-400 hover:text-amber-300 transition-colors"
                                  title="Replay Voice"
                                >
                                  <RotateCcw className="h-2.5 w-2.5" />
                                  <span>Replay Voice</span>
                                </button>
                              ) : null}
                            </>
                          )}
                        </div>

                        <div
                          className={`rounded-2xl p-4 text-sm leading-relaxed ${
                            isUser
                              ? "border border-rose-600/30 bg-gradient-to-br from-rose-950/60 to-slate-900/70 text-slate-100 shadow-md"
                              : "core-glass border border-slate-800 text-slate-200 shadow-lg space-y-2.5"
                          }`}
                        >
                          {m.parts.map((part, idx) => {
                            if (part.type === "text") {
                              return (
                                <p key={idx} className="whitespace-pre-wrap leading-relaxed">
                                  {part.text}
                                </p>
                              );
                            }
                            return null;
                          })}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Rail: Activity Stream (4 cols) */}
            <div className="lg:col-span-4 flex flex-col space-y-3">
              <ActivityStream events={activityEvents} className="flex-1" />
            </div>
          </div>
        )}

        {/* TAB 2: TOOL MATRIX */}
        {activeTab === "tools" && (
          <ToolNetwork
            activeToolName={activeRunningTool}
            onSelectToolExample={(prompt) => {
              setActiveTab("console");
              handleDispatch(prompt);
            }}
          />
        )}

        {/* TAB 3: MARKET INTEL */}
        {activeTab === "market" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-amber-400" />
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
                  Interactive Candlestick Market Telemetry
                </h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500">
                Data Feed: {connectors?.stocks.provider ?? "Universal Yahoo Finance"}
              </span>
            </div>
            <StockChart symbol={ticker ?? "NVDA"} />
          </div>
        )}

        {/* TAB 4: SYSTEM TELEMETRY */}
        {activeTab === "telemetry" && (
          <SystemStatusPanel
            connectors={connectors}
            onRefresh={fetchConnectors}
            isRefreshing={isCheckingConnectors}
            onDisconnectGoogle={handleDisconnectGoogle}
          />
        )}

        {/* TAB 5: MEMORY CORTEX */}
        {activeTab === "memory" && (
          <MemoryCortexPanel isMem0Connected={Boolean(connectors?.mem0.connected)} />
        )}
      </div>
    </div>

      {/* BOTTOM COMMAND BAR CONSOLE */}
      <footer className="border-t border-slate-800/80 pt-3 mt-auto">
        <CommandBar
          input={input}
          setInput={setInput}
          onSubmit={handleDispatch}
          isStreaming={status === "streaming"}
          onStopStreaming={stop}
          voiceMode={voiceMode}
          onToggleVoice={toggleSpeechRecognition}
          liveTranscript={liveTranscript}
        />

        <div className="mt-2 flex items-center justify-between text-[10px] font-mono text-slate-500 px-1">
          <div className="flex items-center gap-3">
            <span>Vision Core: Autonomous AI Operating System</span>
            <span>
              · Mic:{" "}
              {voiceMode === "active"
                ? "Awake (Hearing)"
                : voiceMode === "standby"
                ? "Standby (Say 'Wake Up')"
                : "Muted"}
            </span>
          </div>
          <div>
            <span>Model: Gemini · Groq · OpenRouter</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
