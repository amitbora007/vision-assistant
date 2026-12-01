import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#06080D] px-4 text-center">
      <div className="vision-glass-glow max-w-md rounded-2xl p-8 border border-slate-800">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-amber-500/40 bg-amber-950/30">
          <div className="h-4 w-4 rotate-45 rounded-xs bg-amber-400 animate-mind-stone shadow-[0_0_12px_#F59E0B]" />
        </div>
        <h2 className="mb-2 font-mono text-xl font-bold uppercase tracking-widest text-slate-100">
          404 · Quantum Telemetry Lost
        </h2>
        <p className="mb-6 text-xs text-slate-400">
          The requested coordinate does not exist in Vision's synthezoid neural registry.
        </p>
        <Link
          href="/"
          className="inline-flex rounded-xl bg-gradient-to-r from-emerald-600 via-teal-500 to-emerald-600 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-lg shadow-emerald-950/60 hover:from-emerald-500 hover:to-teal-400 transition-all"
        >
          Return to Neural HUD
        </Link>
      </div>
    </div>
  );
}
