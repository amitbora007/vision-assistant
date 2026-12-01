"use client";

import { useEffect, useState } from "react";
import {
  Brain,
  User,
  ShieldCheck,
  Database,
  Sparkles,
  Save,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
} from "lucide-react";

interface MemoryCortexPanelProps {
  isMem0Connected: boolean;
  className?: string;
}

interface UserProfileRow {
  id: string;
  display_name: string;
  youtube_channel_id: string | null;
  channel_niche: string | null;
  preferences: Record<string, unknown>;
}

interface MemoryVectorRow {
  id: string;
  content: string;
  metadata?: { embeddingSource?: string };
  created_at: string;
}

interface ApprovalLogRow {
  id: string;
  approval_id: string;
  tool_name: string;
  decision: string;
  reason: string | null;
  created_at: string;
}

export function MemoryCortexPanel({ isMem0Connected, className = "" }: MemoryCortexPanelProps) {
  const [displayName, setDisplayName] = useState("Creator");
  const [youtubeChannelId, setYoutubeChannelId] = useState("");
  const [channelNiche, setChannelNiche] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const [vectors, setVectors] = useState<MemoryVectorRow[]>([]);
  const [vectorCount, setVectorCount] = useState(0);
  const [newMemoryNote, setNewMemoryNote] = useState("");
  const [isSavingMemory, setIsSavingMemory] = useState(false);

  const [approvalLogs, setApprovalLogs] = useState<ApprovalLogRow[]>([]);

  const loadCortexData = async () => {
    setIsLoading(true);
    try {
      const [profileRes, memoryRes, approvalsRes] = await Promise.all([
        fetch("/api/profile").then((r) => r.json()),
        fetch("/api/memory").then((r) => r.json()),
        fetch("/api/approvals").then((r) => r.json()),
      ]);

      const profile = profileRes.profile as UserProfileRow | null | undefined;
      if (profile) {
        setDisplayName(profile.display_name || "Creator");
        setYoutubeChannelId(profile.youtube_channel_id ?? "");
        setChannelNiche(profile.channel_niche ?? "");
      }

      if (Array.isArray(memoryRes.memories)) {
        setVectors(memoryRes.memories);
        setVectorCount(Number(memoryRes.totalCount ?? memoryRes.memories.length));
      }

      if (Array.isArray(approvalsRes.logs)) {
        setApprovalLogs(approvalsRes.logs);
      }
    } catch {
      // Keep graceful UI state if database is unreachable
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCortexData();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setIsSavingProfile(true);
    setProfileSavedMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          youtubeChannelId: youtubeChannelId.trim() || null,
          channelNiche: channelNiche.trim() || null,
          preferences: {},
        }),
      });
      if (res.ok) {
        setProfileSavedMsg("Profile synced to Neon user_profiles");
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryNote.trim()) return;
    setIsSavingMemory(true);
    try {
      const res = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newMemoryNote.trim() }),
      });
      if (res.ok) {
        setNewMemoryNote("");
        await loadCortexData();
      }
    } finally {
      setIsSavingMemory(false);
    }
  };

  return (
    <div className={`core-glass rounded-xl p-4 border border-slate-800 shadow-xl space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <div className="flex items-center gap-2">
          <Brain className="h-4 w-4 text-cyan-400" />
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
            Memory Cortex & Persistent Neon Registry
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadCortexData}
            disabled={isLoading}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900/70 px-2 py-0.5 text-[10px] font-mono text-slate-300 hover:border-cyan-500/50 transition-colors"
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <span
            className={`text-[10px] font-mono border px-2 py-0.5 rounded ${
              isMem0Connected
                ? "border-cyan-500/40 bg-cyan-950/40 text-cyan-300"
                : "border-slate-800 bg-slate-900 text-slate-500"
            }`}
          >
            {isMem0Connected ? "Mem0 + Neon pgvector" : "Neon pgvector Active"}
          </span>
        </div>
      </div>

      {/* User Profile Editor (user_profiles table) */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 space-y-3 text-xs font-mono"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-rose-300 font-bold uppercase text-[11px]">
            <User className="h-3.5 w-3.5 text-rose-400" />
            Commander Profile (`user_profiles`)
          </span>
          {profileSavedMsg && (
            <span className="text-[10px] text-emerald-400">{profileSavedMsg}</span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">Display Name</span>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500/60 focus:outline-none"
              placeholder="Creator"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">YouTube Channel ID</span>
            <input
              value={youtubeChannelId}
              onChange={(e) => setYoutubeChannelId(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500/60 focus:outline-none"
              placeholder="UC..."
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] text-slate-400 block">Channel / Focus Niche</span>
            <input
              value={channelNiche}
              onChange={(e) => setChannelNiche(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-100 focus:border-cyan-500/60 focus:outline-none"
              placeholder="AI & Market Analysis"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSavingProfile || !displayName.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/50 px-3 py-1.5 text-[11px] text-cyan-200 hover:bg-cyan-900/50 disabled:opacity-40 transition-colors"
          >
            <Save className="h-3 w-3" />
            <span>{isSavingProfile ? "Saving..." : "Save Profile to Neon"}</span>
          </button>
        </div>
      </form>

      {/* Dual Feed: Neon memory_vectors + hitl_approval_logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs font-mono">
        {/* memory_vectors */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-cyan-300 font-bold uppercase text-[11px]">
              <Database className="h-3.5 w-3.5 text-cyan-400" />
              Vector Memories (`memory_vectors`)
            </span>
            <span className="text-[10px] text-slate-400">{vectorCount} stored</span>
          </div>

          <form onSubmit={handleAddMemory} className="flex gap-1.5">
            <input
              value={newMemoryNote}
              onChange={(e) => setNewMemoryNote(e.target.value)}
              placeholder="Pin a persistent memory note..."
              className="flex-1 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px] text-slate-100 focus:border-cyan-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isSavingMemory || !newMemoryNote.trim()}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-1 text-[11px] text-cyan-200 hover:bg-cyan-900/40 disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
              <span>Store</span>
            </button>
          </form>

          <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
            {vectors.length === 0 ? (
              <p className="text-[10px] text-slate-500 italic py-2">
                No Neon vector memories yet. Chat with Vision or pin a note above.
              </p>
            ) : (
              vectors.map((v) => (
                <div
                  key={v.id}
                  className="rounded-lg border border-slate-800/80 bg-slate-900/50 p-2 text-[10px] text-slate-300 space-y-1"
                >
                  <p className="line-clamp-2 text-slate-200">{v.content}</p>
                  <div className="flex items-center justify-between text-[9px] text-slate-500">
                    <span>{v.metadata?.embeddingSource ?? "vector(768)"}</span>
                    <span>{new Date(v.created_at).toLocaleString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* hitl_approval_logs */}
        <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-amber-300 font-bold uppercase text-[11px]">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              HITL Audit (`hitl_approval_logs`)
            </span>
            <span className="text-[10px] text-slate-400">{approvalLogs.length} recent</span>
          </div>

          <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
            {approvalLogs.length === 0 ? (
              <p className="text-[10px] text-slate-500 italic py-2">
                No authorization decisions recorded yet. Approving or vetoing gated tools logs entries here.
              </p>
            ) : (
              approvalLogs.map((log) => {
                const isApproved = log.decision === "approved";
                return (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-800/80 bg-slate-900/50 p-2 text-[10px] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isApproved ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-slate-200 font-semibold truncate">{log.tool_name}</p>
                        <p className="text-[9px] text-slate-500 truncate">
                          {isApproved ? "Authorized" : log.reason ?? "Vetoed"}
                        </p>
                      </div>
                    </div>
                    <span className="text-[9px] text-slate-500 shrink-0">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <div className="text-[11px] font-mono text-slate-400 bg-slate-900/40 p-3 rounded-lg border border-slate-800">
        <p className="flex items-center gap-1.5 text-slate-300 mb-1">
          <Sparkles className="h-3.5 w-3.5 text-amber-400" />
          <span>Active Context Enrichment:</span>
        </p>
        <p className="text-slate-500 text-[10px]">
          Queries sent to Vision Core inject your `user_profiles` attributes, cosine-matched `memory_vectors` (`vector(768)`), and top-K Mem0 semantic memories before AI inference begins.
        </p>
      </div>
    </div>
  );
}
