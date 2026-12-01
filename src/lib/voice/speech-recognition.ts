"use client";

// TypeScript declarations for SpeechRecognition API
interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionInstance extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: SpeechRecognitionInstance, ev: SpeechRecognitionErrorEvent) => void) | null;
  onend: ((this: SpeechRecognitionInstance, ev: Event) => void) | null;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export type VoiceListeningMode = "standby" | "active" | "off";
export type VoiceRecognitionStatus = "idle" | "standby" | "active" | "processing" | "unsupported" | "error";

export interface SpeechRecognitionCallbacks {
  onTranscript: (transcript: string, isFinal: boolean) => void;
  onStatusChange: (status: VoiceRecognitionStatus, details?: string) => void;
  onWakeUp?: (immediateCommand?: string) => void;
  onSleep?: () => void;
  onCommandReady?: (command: string) => void;
}

// Strict wake phrases so normal words ("vision", "awake", "make up") never false-trigger
const WAKE_WORD_REGEX =
  /(?:^|\b)(?:wake\s*[-]?\s*up(?:\s+vision)?|wakeup|woke\s*up|way\s*cup|hey\s+vision|hi\s+vision|hello\s+vision|ok\s+vision|okay\s+vision|vision\s+wake\s*[-]?\s*up)(?:[\s,.!?]|$)/i;

const WAKE_WORD_STRIP_REGEX =
  /(?:^|\b)(?:wake\s*[-]?\s*up(?:\s+vision)?|wakeup|woke\s*up|way\s*cup|hey\s+vision|hi\s+vision|hello\s+vision|ok\s+vision|okay\s+vision|vision\s+wake\s*[-]?\s*up)(?:[\s,.!?]|$)/gi;

const SLEEP_WORD_REGEX =
  /(?:^|\b)(?:go\s+to\s+sleep|stand\s+down|sleep\s+now|vision\s+sleep|cancel\s+listening|quiet)(?:[\s,.]|$)/i;

function normalizeForEchoCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export class VisionVoiceCommander {
  private recognition: SpeechRecognitionInstance | null = null;
  private mode: VoiceListeningMode = "standby";
  private desiredRunning = true;
  private isStarted = false;
  private isStarting = false;
  private isDeafened = false; // Prevents hearing Vision's own voice during TTS
  private deafenWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
  private postTtsCooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private autoSendTimer: ReturnType<typeof setTimeout> | null = null;
  private sleepInactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private restartTimer: ReturnType<typeof setTimeout> | null = null;
  private sessionFinalTranscript = "";
  private currentTurnFinalTranscript = "";
  private resultOffset = 0;
  private lastResultsLength = 0;
  private lastSpokenNormalized = "";
  private lastSpokenAt = 0;
  private callbacks: SpeechRecognitionCallbacks;

  constructor(callbacks: SpeechRecognitionCallbacks) {
    this.callbacks = callbacks;
    this.initRecognition();
  }

  private initRecognition() {
    if (typeof window === "undefined") return;

    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) {
      this.callbacks.onStatusChange(
        "unsupported",
        "Speech recognition is not supported in this browser. Please use Google Chrome, Microsoft Edge, or Safari."
      );
      return;
    }

    try {
      // Cleanly teardown any prior instance before creating a new one
      if (this.recognition) {
        try {
          this.recognition.onstart = null;
          this.recognition.onresult = null;
          this.recognition.onerror = null;
          this.recognition.onend = null;
          this.recognition.abort();
        } catch {
          // ignore abort errors
        }
        this.recognition = null;
      }

      const rec = new SpeechRecognitionAPI();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";

      rec.onstart = () => {
        this.isStarted = true;
        this.isStarting = false;
        this.resultOffset = 0;
        this.lastResultsLength = 0;
        if (this.mode === "active") {
          this.callbacks.onStatusChange("active", "Vision is awake. Listening for command...");
        } else if (this.mode === "standby") {
          this.callbacks.onStatusChange("standby", "Standby listening active. Say 'wake up' to engage.");
        }
      };

      rec.onresult = (event: SpeechRecognitionEvent) => {
        // If deafened (Vision is speaking via TTS or in post-TTS echo cooldown), ignore audio
        if (this.isDeafened) {
          return;
        }

        this.lastResultsLength = event.results.length;

        // ==========================================
        // 1. STANDBY MODE: Waiting for Wake Phrase
        // ==========================================
        if (this.mode === "standby") {
          let wakeIdx = -1;
          for (let i = this.resultOffset; i < event.results.length; ++i) {
            const chunk = event.results[i]?.[0]?.transcript?.trim() ?? "";
            if (!chunk || this.isEchoTranscript(chunk)) continue;
            if (WAKE_WORD_REGEX.test(chunk)) {
              wakeIdx = i;
            }
          }

          if (wakeIdx === -1) {
            return;
          }

          // Lock active capture starting from the result containing the wake phrase
          this.resultOffset = wakeIdx;

          let wakeFinal = "";
          let wakeInterim = "";
          for (let i = wakeIdx; i < event.results.length; ++i) {
            const item = event.results[i];
            if (!item) continue;
            const chunk = item[0]?.transcript?.trim() ?? "";
            if (!chunk) continue;
            if (item.isFinal) {
              wakeFinal += (wakeFinal ? " " : "") + chunk;
            } else {
              wakeInterim += (wakeInterim ? " " : "") + chunk;
            }
          }

          const cleanedFinal = wakeFinal.replace(WAKE_WORD_STRIP_REGEX, " ").replace(/\s+/g, " ").trim();
          const cleanedInterim = wakeInterim.replace(WAKE_WORD_STRIP_REGEX, " ").replace(/\s+/g, " ").trim();
          const commandAfterWake = [cleanedFinal, cleanedInterim].filter(Boolean).join(" ").trim();

          if (commandAfterWake && this.isEchoTranscript(commandAfterWake)) {
            this.resultOffset = event.results.length;
            return;
          }

          this.mode = "active";
          this.sessionFinalTranscript = "";
          this.currentTurnFinalTranscript = cleanedFinal;
          this.callbacks.onStatusChange("active", "Vision Core is awake. Listening for command...");
          this.resetInactivityTimer();

          if (commandAfterWake) {
            this.callbacks.onWakeUp?.(commandAfterWake);
            this.callbacks.onTranscript(commandAfterWake, Boolean(cleanedFinal) && !cleanedInterim);
            this.scheduleCommandDispatch(commandAfterWake, Boolean(cleanedFinal) && !cleanedInterim);
          } else {
            this.callbacks.onWakeUp?.(undefined);
            this.callbacks.onTranscript("", false);
          }
          return;
        }

        // ==========================================
        // 2. ACTIVE MODE: Listening for Command
        // ==========================================
        if (this.mode === "active") {
          let turnFinal = "";
          let turnInterim = "";

          for (let i = this.resultOffset; i < event.results.length; ++i) {
            const item = event.results[i];
            if (!item) continue;
            const chunk = item[0]?.transcript?.trim() ?? "";
            if (!chunk) continue;
            if (item.isFinal) {
              turnFinal += (turnFinal ? " " : "") + chunk;
            } else {
              turnInterim += (turnInterim ? " " : "") + chunk;
            }
          }

          const cleanedTurnFinal = turnFinal.replace(WAKE_WORD_STRIP_REGEX, " ").replace(/\s+/g, " ").trim();
          const cleanedTurnInterim = turnInterim.replace(WAKE_WORD_STRIP_REGEX, " ").replace(/\s+/g, " ").trim();

          this.currentTurnFinalTranscript = cleanedTurnFinal;

          const combinedFinal = [this.sessionFinalTranscript, cleanedTurnFinal]
            .filter(Boolean)
            .join(" ")
            .trim();

          const cleanedCommand = [combinedFinal, cleanedTurnInterim]
            .filter(Boolean)
            .join(" ")
            .trim();

          if (!cleanedCommand) {
            return;
          }

          // Ignore residual speaker echo of Vision's own voice
          if (this.isEchoTranscript(cleanedCommand)) {
            this.resultOffset = event.results.length;
            this.sessionFinalTranscript = "";
            this.currentTurnFinalTranscript = "";
            return;
          }

          this.resetInactivityTimer();

          // Check for sleep command
          if (SLEEP_WORD_REGEX.test(cleanedCommand)) {
            this.putToSleep();
            return;
          }

          const isFinalOnly = Boolean(cleanedTurnFinal) && !cleanedTurnInterim;
          this.callbacks.onTranscript(cleanedCommand, isFinalOnly);
          this.scheduleCommandDispatch(cleanedCommand, isFinalOnly);
        }
      };

      rec.onerror = (event: SpeechRecognitionErrorEvent) => {
        this.isStarting = false;
        if (event.error === "no-speech") {
          return; // Ignore natural silence intervals
        }
        if (event.error === "not-allowed") {
          this.isStarted = false;
          this.callbacks.onStatusChange(
            "error",
            "Microphone access needed. Click the mic button to allow voice commands."
          );
        } else if (event.error !== "aborted") {
          console.warn("[Vision Voice] Speech recognition warning:", event.error);
        }
      };

      rec.onend = () => {
        this.isStarted = false;
        this.isStarting = false;

        // If recognizer ended during active listening turn, preserve whatever final transcript was produced
        if (this.mode === "active" && this.currentTurnFinalTranscript) {
          this.sessionFinalTranscript = [this.sessionFinalTranscript, this.currentTurnFinalTranscript]
            .filter(Boolean)
            .join(" ")
            .trim();
          this.currentTurnFinalTranscript = "";
        }

        // Continuous auto-restart loop if user wants listening active and not paused for TTS
        if (this.desiredRunning && this.mode !== "off" && !this.isDeafened) {
          this.scheduleRestart(150);
        } else if (!this.desiredRunning || this.mode === "off") {
          this.callbacks.onStatusChange("idle");
        }
      };

      this.recognition = rec;
    } catch (err) {
      this.isStarted = false;
      this.isStarting = false;
      this.callbacks.onStatusChange(
        "error",
        err instanceof Error ? err.message : "Failed to initialize voice recognition"
      );
    }
  }

  private teardownRecognition() {
    if (this.recognition) {
      try {
        this.recognition.onstart = null;
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // ignore abort errors
      }
      this.recognition = null;
    }
    this.isStarted = false;
    this.isStarting = false;
    this.resultOffset = 0;
    this.lastResultsLength = 0;
  }

  /**
   * Records text Vision is about to vocalize so residual speaker echo
   * can be rejected if any leaks past the TTS cooldown window.
   */
  recordSpokenOutput(text: string) {
    const normalized = normalizeForEchoCheck(text);
    if (!normalized) return;
    this.lastSpokenNormalized = normalized;
    this.lastSpokenAt = Date.now();
  }

  private isEchoTranscript(text: string): boolean {
    if (!this.lastSpokenNormalized || Date.now() - this.lastSpokenAt > 20_000) {
      return false;
    }
    const normalized = normalizeForEchoCheck(text);
    if (!normalized) return false;

    const words = normalized.split(" ").filter(Boolean);
    // Built-in greeting/system phrases should never execute as commands
    if (
      normalized.includes("vision core online") ||
      normalized.includes("standing by") ||
      normalized.includes("good afternoon creator") ||
      normalized.includes("good morning creator") ||
      normalized.includes("good evening creator")
    ) {
      return true;
    }

    // Reject multi-word transcripts (>= 3 words) that appear verbatim in Vision's recent speech
    if (words.length >= 3 && this.lastSpokenNormalized.includes(normalized)) {
      return true;
    }

    return false;
  }

  /**
   * Physically suspends microphone recognition while Vision speaks aloud
   * to prevent SpeechRecognition from buffering Vision's own TTS audio,
   * and waits for acoustic echo decay before resuming.
   */
  deafen(shouldDeafen: boolean, maxMs = 60_000) {
    if (this.deafenWatchdogTimer) {
      clearTimeout(this.deafenWatchdogTimer);
      this.deafenWatchdogTimer = null;
    }
    if (this.postTtsCooldownTimer) {
      clearTimeout(this.postTtsCooldownTimer);
      this.postTtsCooldownTimer = null;
    }

    if (shouldDeafen) {
      this.isDeafened = true;
      if (this.autoSendTimer) {
        clearTimeout(this.autoSendTimer);
        this.autoSendTimer = null;
      }
      if (this.restartTimer) {
        clearTimeout(this.restartTimer);
        this.restartTimer = null;
      }
      this.sessionFinalTranscript = "";
      this.currentTurnFinalTranscript = "";
      // Physically abort active recognition so browser stops buffering TTS audio
      this.teardownRecognition();

      // Safety watchdog: automatically resume after maxMs if TTS onend is dropped
      this.deafenWatchdogTimer = setTimeout(() => {
        if (this.isDeafened) {
          this.deafen(false);
        }
      }, Math.max(12_000, maxMs));
      return;
    }

    // Wait for speaker/room acoustic tail to decay before reopening the mic
    if (!this.isDeafened) {
      return;
    }

    this.postTtsCooldownTimer = setTimeout(() => {
      this.postTtsCooldownTimer = null;
      this.isDeafened = false;
      this.sessionFinalTranscript = "";
      this.currentTurnFinalTranscript = "";
      if (this.desiredRunning && this.mode !== "off") {
        this.start();
      }
    }, 850);
  }

  /**
   * Forcibly destroys the current SpeechRecognition instance and starts
   * a fresh, clean audio recognition session. Critical for recovering from
   * Chrome/Linux Web Speech API stream stalls between interaction turns.
   */
  forceRestart(targetMode?: VoiceListeningMode, overrideDeafen = true) {
    if (targetMode) {
      this.mode = targetMode;
    }
    this.desiredRunning = this.mode !== "off";

    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (overrideDeafen) {
      if (this.deafenWatchdogTimer) {
        clearTimeout(this.deafenWatchdogTimer);
        this.deafenWatchdogTimer = null;
      }
      if (this.postTtsCooldownTimer) {
        clearTimeout(this.postTtsCooldownTimer);
        this.postTtsCooldownTimer = null;
      }
      this.isDeafened = false;
    }

    if (this.mode === "off") {
      this.stop();
      return;
    }

    this.teardownRecognition();

    if (!this.isDeafened) {
      this.initRecognition();
      this.start();
    }
  }

  private scheduleRestart(delayMs = 100) {
    if (this.restartTimer) clearTimeout(this.restartTimer);
    this.restartTimer = setTimeout(() => {
      if (this.desiredRunning && this.mode !== "off" && !this.isDeafened && !this.isStarted && !this.isStarting) {
        this.start();
      }
    }, delayMs);
  }

  private scheduleCommandDispatch(command: string, isFinal = false) {
    if (this.autoSendTimer) {
      clearTimeout(this.autoSendTimer);
      this.autoSendTimer = null;
    }

    const trimmed = command.trim();
    if (!trimmed) return;

    // Calculate natural silence pause duration based on utterance length:
    // Avoid cutting off the user when they take a brief breath or think between words
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    let delay = isFinal ? 2200 : 2800;
    if (wordCount <= 2) {
      delay = 3200; // User just began speaking, give them ample time to finish their prompt
    } else if (wordCount <= 5) {
      delay = isFinal ? 2500 : 3000;
    }

    this.autoSendTimer = setTimeout(() => {
      const finalCommand = command.trim();
      if (this.mode === "active" && finalCommand) {
        this.sessionFinalTranscript = "";
        this.currentTurnFinalTranscript = "";
        this.resultOffset = this.lastResultsLength;
        if (this.callbacks.onCommandReady) {
          this.callbacks.onCommandReady(finalCommand);
        }
        this.putToSleep();
      }
    }, delay);
  }

  private resetInactivityTimer() {
    if (this.sleepInactivityTimer) clearTimeout(this.sleepInactivityTimer);
    // After 35 seconds of silence in active mode, return to standby
    this.sleepInactivityTimer = setTimeout(() => {
      if (this.mode === "active") {
        this.putToSleep();
      }
    }, 35_000);
  }

  putToSleep() {
    if (this.autoSendTimer) {
      clearTimeout(this.autoSendTimer);
      this.autoSendTimer = null;
    }
    if (this.sleepInactivityTimer) {
      clearTimeout(this.sleepInactivityTimer);
      this.sleepInactivityTimer = null;
    }
    const wasActive = this.mode === "active";
    this.sessionFinalTranscript = "";
    this.currentTurnFinalTranscript = "";
    this.resultOffset = this.lastResultsLength;
    this.mode = "standby";

    if (wasActive && this.callbacks.onSleep) {
      this.callbacks.onSleep();
    }
    this.callbacks.onStatusChange("standby", "Standby listening active. Say 'wake up' to engage.");

    if (!this.isDeafened && !this.isStarted && !this.isStarting && this.desiredRunning) {
      this.start();
    }
  }

  wakeUp(immediateCommand?: string) {
    if (this.deafenWatchdogTimer) {
      clearTimeout(this.deafenWatchdogTimer);
      this.deafenWatchdogTimer = null;
    }
    if (this.postTtsCooldownTimer) {
      clearTimeout(this.postTtsCooldownTimer);
      this.postTtsCooldownTimer = null;
    }
    this.isDeafened = false;
    this.mode = "active";
    this.sessionFinalTranscript = "";
    this.currentTurnFinalTranscript = "";
    this.resultOffset = this.lastResultsLength;
    this.callbacks.onStatusChange("active", "Vision Core is awake. Listening for command...");
    this.resetInactivityTimer();
    if (this.callbacks.onWakeUp) {
      this.callbacks.onWakeUp(immediateCommand);
    }
    if (immediateCommand) {
      this.scheduleCommandDispatch(immediateCommand, false);
    }
    if (!this.isStarted && !this.isStarting) {
      this.start();
    }
  }

  setMode(newMode: VoiceListeningMode) {
    this.mode = newMode;
    if (newMode === "off") {
      this.desiredRunning = false;
      this.stop();
    } else {
      this.forceRestart(newMode, false);
    }
  }

  start() {
    this.desiredRunning = true;
    if (this.isDeafened) return;
    if (!this.recognition) {
      this.initRecognition();
    }
    if (!this.recognition || this.isStarted || this.isStarting) return;

    try {
      this.isStarting = true;
      this.recognition.start();
    } catch {
      this.isStarting = false;
      // If start failed because recognition state was mismatched, force a clean recreate
      setTimeout(() => {
        if (!this.isStarted && !this.isDeafened && this.desiredRunning && this.mode !== "off") {
          this.forceRestart(undefined, false);
        }
      }, 150);
    }
  }

  stop() {
    this.desiredRunning = false;
    this.mode = "off";
    if (this.autoSendTimer) clearTimeout(this.autoSendTimer);
    if (this.sleepInactivityTimer) clearTimeout(this.sleepInactivityTimer);
    if (this.restartTimer) clearTimeout(this.restartTimer);
    if (this.deafenWatchdogTimer) clearTimeout(this.deafenWatchdogTimer);
    if (this.postTtsCooldownTimer) clearTimeout(this.postTtsCooldownTimer);
    this.isDeafened = false;

    this.teardownRecognition();
    this.callbacks.onStatusChange("idle");
  }

  toggleListening() {
    if (this.mode === "off") {
      this.setMode("standby");
    } else if (this.mode === "standby") {
      this.wakeUp();
    } else {
      this.putToSleep();
    }
  }

  get currentMode(): VoiceListeningMode {
    return this.mode;
  }

  get isAwake(): boolean {
    return this.mode === "active";
  }
}
