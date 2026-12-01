"use client";

/**
 * Strips markdown, code blocks, URLs, and JSON blobs
 * so speech synthesis sounds natural, conversational, and articulate.
 */
export function cleanTextForSpeech(raw: string): string {
  if (!raw) return "";

  let cleaned = raw;

  // Remove fenced code blocks
  cleaned = cleaned.replace(/```[\s\S]*?```/g, " [code block omitted] ");

  // Remove inline code
  cleaned = cleaned.replace(/`([^`]+)`/g, "$1");

  // Remove markdown images and links
  cleaned = cleaned.replace(/!\[.*?\]\(.*?\)/g, "");
  cleaned = cleaned.replace(/\[(.*?)\]\(.*?\)/g, "$1");

  // Remove JSON blocks like {"draftId": ...}
  cleaned = cleaned.replace(/\{[\s\S]*?\}/g, "");

  // Remove markdown headers, bold, italics, strikethrough, blockquotes
  cleaned = cleaned.replace(/^#{1,6}\s+/gm, "");
  cleaned = cleaned.replace(/(\*\*|__)(.*?)\1/g, "$2");
  cleaned = cleaned.replace(/(\*|_)(.*?)\1/g, "$2");
  cleaned = cleaned.replace(/~~(.*?)~~/g, "$1");
  cleaned = cleaned.replace(/^\s*>\s+/gm, "");
  cleaned = cleaned.replace(/^\s*[-*+]\s+/gm, "");
  cleaned = cleaned.replace(/^\s*\d+\.\s+/gm, "");

  // Remove URLs
  cleaned = cleaned.replace(/https?:\/\/\S+/g, "");

  // Remove excess whitespace and line breaks
  cleaned = cleaned.replace(/\s+/g, " ").trim();

  return cleaned;
}

export function getTimeOfDayGreeting(name = "Creator"): string {
  const hour = new Date().getHours();
  let timeSalutation = "Good morning";
  if (hour >= 12 && hour < 17) {
    timeSalutation = "Good afternoon";
  } else if (hour >= 17 && hour < 22) {
    timeSalutation = "Good evening";
  } else if (hour >= 22 || hour < 5) {
    timeSalutation = "Greetings";
  }

  return `${timeSalutation}, ${name}. Vision Core online. Standing by.`;
}

export function getReturnGreeting(name = "Creator"): string {
  return `Conduits active, ${name}. Standing by.`;
}

export function getWakeAcknowledgment(): string {
  const options = [
    "I am awake, Creator. How may I assist you?",
    "Synthezoid core engaged. Standing by for your command.",
    "Online and listening, Creator. State your objective.",
    "Mind stone conduit active. Ready for your instructions.",
  ];
  return options[Math.floor(Math.random() * options.length)] ?? options[0];
}

export function getSleepAcknowledgment(): string {
  return "Standing down to passive monitoring. Say 'wake up' whenever you need me.";
}

export interface SpeakOptions {
  messageId?: string;
  onDone?: () => void;
}

export class VisionVoiceSynthesizer {
  private isMuted = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private activeMessageId: string | null = null;
  private isSpeakingActive = false;
  private onSpeakingChange?: (isSpeaking: boolean, messageId?: string | null, estimatedDurationMs?: number) => void;
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private activeUtterances: Set<SpeechSynthesisUtterance> = new Set();
  private keepAliveInterval: ReturnType<typeof setInterval> | null = null;
  private fallbackEndTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    onSpeakingChange?: (isSpeaking: boolean, messageId?: string | null, estimatedDurationMs?: number) => void
  ) {
    this.onSpeakingChange = onSpeakingChange;
    this.initVoice();
  }

  private initVoice() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    const findVoice = () => {
      const voices = window.speechSynthesis.getVoices();
      if (!voices || voices.length === 0) return;

      // Vision character voice preference: Articulate British English male voice
      const preferred =
        voices.find((v) => v.lang.startsWith("en-GB") && /male|daniel|george|oliver/i.test(v.name)) ||
        voices.find((v) => v.name.includes("Google UK English Male")) ||
        voices.find((v) => v.lang.startsWith("en-GB")) ||
        voices.find((v) => v.lang.startsWith("en") && /male/i.test(v.name)) ||
        voices.find((v) => v.lang.startsWith("en-US")) ||
        voices[0];

      this.preferredVoice = preferred ?? null;
    };

    findVoice();
    if (window.speechSynthesis.onvoiceschanged !== undefined) {
      window.speechSynthesis.onvoiceschanged = findVoice;
    }
  }

  speak(text: string, optionsOrDone?: SpeakOptions | (() => void)) {
    const options: SpeakOptions =
      typeof optionsOrDone === "function" ? { onDone: optionsOrDone } : optionsOrDone ?? {};

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      options.onDone?.();
      return;
    }

    if (this.isMuted) {
      options.onDone?.();
      return;
    }

    // Cancel any previous speech silently before starting the new utterance
    this.stop(true);

    const textToSpeak = cleanTextForSpeech(text);
    if (!textToSpeak) {
      if (this.isSpeakingActive) {
        this.isSpeakingActive = false;
        this.onSpeakingChange?.(false, null);
      }
      options.onDone?.();
      return;
    }

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    if (this.preferredVoice) {
      utterance.voice = this.preferredVoice;
    }

    // Vision characteristics: calm, resonant, deliberate, articulate
    utterance.pitch = 0.94;
    utterance.rate = 1.02;
    utterance.volume = 1.0;

    // Conservative duration estimate so deafen watchdog covers long responses
    const estimatedDurationMs = Math.max(4000, Math.ceil(textToSpeak.length / 7) * 1000 + 5000);

    // Prevent Chromium garbage-collecting the utterance mid-speech
    this.activeUtterances.add(utterance);
    this.currentUtterance = utterance;
    this.activeMessageId = options.messageId ?? null;

    // Notify listeners (and deafen/abort SpeechRecognition) BEFORE audio playback starts
    this.isSpeakingActive = true;
    this.onSpeakingChange?.(true, this.activeMessageId, estimatedDurationMs);

    utterance.onstart = () => {
      // Chromium workaround: prevent speech pausing after 14 seconds
      if (this.keepAliveInterval) clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = setInterval(() => {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          if (window.speechSynthesis.speaking) {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          }
        }
      }, 4000);
    };

    let cleanedUp = false;
    const cleanup = () => {
      if (cleanedUp) return;
      cleanedUp = true;

      if (this.keepAliveInterval) {
        clearInterval(this.keepAliveInterval);
        this.keepAliveInterval = null;
      }
      if (this.fallbackEndTimer) {
        clearTimeout(this.fallbackEndTimer);
        this.fallbackEndTimer = null;
      }
      this.activeUtterances.delete(utterance);
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null;
        this.activeMessageId = null;
        this.isSpeakingActive = false;
        this.onSpeakingChange?.(false, null);
      }
      options.onDone?.();
    };

    utterance.onend = cleanup;
    utterance.onerror = (e) => {
      // "interrupted" or "canceled" are standard when stopping early
      if (e.error !== "interrupted" && e.error !== "canceled") {
        console.warn("[Vision Audio]", e.error);
      }
      cleanup();
    };

    // Watchdog timer: ensure speaking flag and deafen state never permanently lock
    // if Chromium fails to emit onend
    this.fallbackEndTimer = setTimeout(() => {
      cleanup();
    }, estimatedDurationMs);

    window.speechSynthesis.speak(utterance);
  }

  stop(silent = false) {
    if (this.keepAliveInterval) {
      clearInterval(this.keepAliveInterval);
      this.keepAliveInterval = null;
    }
    if (this.fallbackEndTimer) {
      clearTimeout(this.fallbackEndTimer);
      this.fallbackEndTimer = null;
    }
    this.activeUtterances.clear();

    const wasSpeaking = this.isSpeakingActive;
    this.currentUtterance = null;
    this.activeMessageId = null;
    this.isSpeakingActive = false;

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }

    if (!silent && wasSpeaking) {
      this.onSpeakingChange?.(false, null);
    }
  }

  setMute(mute: boolean) {
    this.isMuted = mute;
    if (mute) {
      this.stop();
    }
  }

  get muted(): boolean {
    return this.isMuted;
  }

  get speaking(): boolean {
    return Boolean(this.currentUtterance);
  }

  get currentSpeakingMessageId(): string | null {
    return this.activeMessageId;
  }
}
