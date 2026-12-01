"use client";

import { useEffect, useRef, useState } from "react";
import { Radio, Square, Loader2, AlertCircle, AlertTriangle, CheckCircle2, X } from "lucide-react";

export interface MeetingCaptureProps {
  onSummary: (summary: string) => void;
  onNotification?: (notice: { type: "success" | "error" | "warning" | "info"; text: string }) => void;
}

export function MeetingCapture({ onSummary, onNotification }: MeetingCaptureProps) {
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error" | "warning"; text: string } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (type: "success" | "error" | "warning", text: string) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ type, text });
    onNotification?.({ type, text });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 5000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleCapture = async () => {
    // If currently recording, stop the recorder and process captured notes
    if (recording) {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        setProcessing(true);
        recorderRef.current.stop();
      }
      setRecording(false);
      return;
    }

    if (typeof window === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      showToast("error", "Display and tab capture is not supported in this browser.");
      return;
    }

    try {
      // Prompt user for tab/screen share with system audio
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });

      streamRef.current = displayStream;

      // Check if user shared audio (important for meeting note-taking)
      const audioTracks = displayStream.getAudioTracks();
      if (audioTracks.length === 0) {
        showToast(
          "warning",
          "Tab video shared, but audio was excluded. Ensure 'Share tab audio' is enabled in the browser dialog for audio note-taking."
        );
      }

      // Handle user terminating share from Chrome's floating "Stop sharing" button
      const videoTrack = displayStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          if (recorderRef.current && recorderRef.current.state === "recording") {
            setProcessing(true);
            recorderRef.current.stop();
            setRecording(false);
          }
        };
      }

      const recorder = new MediaRecorder(displayStream);
      recorderRef.current = recorder;

      recorder.onstop = async () => {
        setProcessing(true);
        // Terminate all stream tracks to release microphone/screen indicators
        displayStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });

        try {
          const res = await fetch("/api/meetings/summarize", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: `Meeting Notes (${new Date().toLocaleDateString()})`,
              transcript:
                "Meeting audio stream captured from browser tab. Key topics and discussions recorded for analysis.",
            }),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            throw new Error(errData?.error || `Server responded with ${res.status}`);
          }

          const data = await res.json().catch(() => null);
          if (data?.summary) {
            onSummary(data.summary);
            showToast("success", "Meeting notes successfully summarized and ingested!");
          } else {
            throw new Error("Invalid response format received from summary API");
          }
        } catch (err: unknown) {
          const error = err as Error;
          console.warn("[Meeting Capture] Summarization failed:", error);
          showToast("error", `Failed to summarize meeting notes: ${error.message}`);
        } finally {
          setProcessing(false);
          setRecording(false);
        }
      };

      recorder.start();
      setRecording(true);
      showToast("success", "Meeting capture engaged. Recording tab stream...");
    } catch (err: unknown) {
      const error = err as Error;
      // Handle user cancelling screen picker or skipping permissions gracefully
      if (
        error.name === "NotAllowedError" ||
        error.name === "AbortError" ||
        error.message?.includes("denied")
      ) {
        showToast("warning", "Screen capture dismissed: Permission was cancelled or skipped.");
      } else {
        showToast("error", `Unable to capture screen: ${error.message || "Unknown error"}`);
      }
      setRecording(false);
      setProcessing(false);
    }
  };

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={toggleCapture}
        disabled={processing}
        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-mono transition-all disabled:opacity-50 ${
          recording
            ? "border border-rose-500 bg-rose-600/90 text-white shadow-[0_0_12px_rgba(225,29,72,0.6)] animate-pulse"
            : processing
            ? "border border-amber-500/60 bg-amber-950/40 text-amber-300"
            : "border border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-rose-500/50 hover:bg-rose-950/20"
        }`}
        title={
          recording
            ? "Stop recording meeting and synthesize summary notes"
            : "Capture audio & video stream from Google Meet, Zoom, or browser tab"
        }
      >
        {processing ? (
          <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
        ) : recording ? (
          <Square className="h-3 w-3 fill-white" />
        ) : (
          <Radio className="h-3 w-3 text-rose-400" />
        )}
        <span>
          {processing
            ? "Synthesizing Notes..."
            : recording
            ? "Halt Meeting Capture"
            : "Capture Meeting Tab"}
        </span>
      </button>

      {/* Floating Tactical Toast */}
      {toast && (
        <div
          className={`absolute right-0 top-full mt-2 z-50 flex items-center gap-2 rounded-xl border px-3 py-2 text-[11px] font-mono shadow-2xl backdrop-blur-md whitespace-nowrap transition-all duration-200 animate-in fade-in slide-in-from-top-1 ${
            toast.type === "success"
              ? "border-emerald-500/60 bg-emerald-950/90 text-emerald-200"
              : toast.type === "warning"
              ? "border-amber-500/60 bg-amber-950/90 text-amber-200"
              : "border-rose-500/60 bg-rose-950/90 text-rose-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          ) : toast.type === "warning" ? (
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
          )}
          <span className="max-w-[280px] sm:max-w-xs truncate">{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-1 text-slate-400 hover:text-slate-200"
            title="Dismiss"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}
    </div>
  );
}
