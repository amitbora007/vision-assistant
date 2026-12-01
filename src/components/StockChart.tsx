"use client";

import { useEffect, useRef, useState } from "react";
import { createChart, CandlestickSeries, LineSeries, type IChartApi } from "lightweight-charts";
import { Search, TrendingUp, AlertCircle } from "lucide-react";

const POPULAR_TICKERS = [
  "NVDA",
  "AAPL",
  "TSLA",
  "RELIANCE.NS",
  "TCS.NS",
  "INFY.NS",
  "HDFCBANK.NS",
  "^NSEI",
];

export function StockChart({ symbol: initialSymbol = "NVDA" }: { symbol?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [activeSymbol, setActiveSymbol] = useState(initialSymbol);
  const [searchInput, setSearchInput] = useState("");
  const [resolvedInfo, setResolvedInfo] = useState<{
    symbol: string;
    companyName?: string;
    currency?: string;
    exchange?: string;
    latestClose: number | null;
    rsi14: number | null;
    source: string;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActiveSymbol(initialSymbol);
  }, [initialSymbol]);

  useEffect(() => {
    let active = true;
    let chart: IChartApi | null = null;

    setLoading(true);
    setError(null);

    (async () => {
      try {
        const res = await fetch(`/api/stocks?symbol=${encodeURIComponent(activeSymbol)}`);
        const data = await res.json();
        if (!active) return;

        setLoading(false);

        if (data.error || !data.candles?.length) {
          setError(data.error || `No market candles available for ${activeSymbol}.`);
          setResolvedInfo(null);
          return;
        }

        setResolvedInfo({
          symbol: data.symbol || activeSymbol,
          companyName: data.companyName,
          currency: data.currency,
          exchange: data.exchange,
          latestClose: data.latestClose ?? null,
          rsi14: data.rsi14 ?? null,
          source: data.source ?? "unknown",
        });

        if (!containerRef.current) return;
        containerRef.current.innerHTML = "";

        chart = createChart(containerRef.current, {
          height: 250,
          layout: { background: { color: "#06080D" }, textColor: "#CBD5E1" },
          grid: { vertLines: { color: "#1E293B" }, horzLines: { color: "#1E293B" } },
        });

        const candleSeries = chart.addSeries(CandlestickSeries, {
          upColor: "#00E599",
          downColor: "#F43F5E",
          borderVisible: false,
          wickUpColor: "#00E599",
          wickDownColor: "#F43F5E",
        });
        candleSeries.setData(data.candles);

        if (data.sma20?.length) {
          const smaSeries = chart.addSeries(LineSeries, { color: "#F59E0B", lineWidth: 2 });
          smaSeries.setData(data.sma20);
        }

        chart.timeScale().fitContent();
      } catch {
        if (!active) return;
        setLoading(false);
        setError("Failed to load telemetry data.");
      }
    })();

    return () => {
      active = false;
      chart?.remove();
    };
  }, [activeSymbol]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchInput.trim()) {
      setActiveSymbol(searchInput.trim().toUpperCase());
      setSearchInput("");
    }
  };

  return (
    <div className="vision-glass rounded-2xl border border-slate-800 p-4 shadow-xl">
      {/* Top Header with Search and Quick Select */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-amber-400" />
          <span className="font-mono text-xs uppercase tracking-wider text-slate-300 font-bold">
            Synthezoid Market Telemetry
          </span>
        </div>

        {/* Search input for any ticker or company */}
        <form onSubmit={handleSearch} className="flex items-center gap-1.5">
          <div className="relative">
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search ticker or company (e.g. AAPL, TSLA)..."
              className="w-48 sm:w-56 rounded-lg border border-slate-700 bg-slate-900/80 px-2.5 py-1 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-xs font-mono text-amber-300 hover:bg-amber-900/40 transition-colors"
          >
            <Search className="h-3 w-3" />
            <span>Search</span>
          </button>
        </form>
      </div>

      {/* Quick Select Preset Chips */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[10px] font-mono uppercase text-slate-500">Presets:</span>
        {POPULAR_TICKERS.map((sym) => (
          <button
            key={sym}
            type="button"
            onClick={() => setActiveSymbol(sym)}
            className={`rounded-md px-2 py-0.5 text-[11px] font-mono transition-all ${
              activeSymbol === sym
                ? "border border-amber-500/60 bg-amber-950/60 text-amber-300 shadow-[0_0_8px_rgba(245,158,11,0.2)]"
                : "border border-slate-800 bg-slate-900/40 text-slate-400 hover:text-slate-200 hover:border-slate-700"
            }`}
          >
            {sym}
          </button>
        ))}
      </div>

      {/* Ticker & Technicals Stat Bar */}
      <div className="mb-2 flex flex-wrap items-center justify-between text-xs text-slate-300 bg-slate-900/50 rounded-lg p-2.5 border border-slate-800/60">
        <div className="flex items-center gap-2">
          <span className="font-bold text-amber-400 font-mono text-sm tracking-wide">
            {resolvedInfo?.symbol || activeSymbol}
          </span>
          {resolvedInfo?.exchange && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300 border border-slate-700">
              {resolvedInfo.exchange}
            </span>
          )}
          {resolvedInfo?.companyName && (
            <span className="text-slate-400 text-xs hidden sm:inline truncate max-w-xs">
              ({resolvedInfo.companyName})
            </span>
          )}
          {resolvedInfo?.latestClose !== null && resolvedInfo?.latestClose !== undefined && (
            <span className="rounded bg-emerald-950/40 px-2 py-0.5 text-xs font-mono font-semibold text-emerald-400 border border-emerald-500/30">
              {resolvedInfo?.currency === "INR" || activeSymbol.endsWith(".NS") || activeSymbol.endsWith(".BO") ? "₹" : "$"}
              {resolvedInfo.latestClose.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400">
          <span>RSI(14): <strong className="text-slate-200">{resolvedInfo?.rsi14 ?? "N/A"}</strong></span>
          <span>Feed: <strong className="text-slate-200 uppercase">{resolvedInfo?.source ?? "Yahoo"}</strong></span>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 z-10 rounded-lg">
            <span className="text-xs font-mono text-amber-400 animate-pulse">Loading market telemetry...</span>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-rose-900/50 bg-rose-950/30 p-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <div ref={containerRef} className="w-full min-h-[250px]" />
      </div>

      <div className="mt-2.5 flex items-center justify-between text-[10px] font-mono text-slate-500">
        <span>Daily Candles + SMA-20 (Gold line)</span>
        <span>Research purpose only · Not financial advice</span>
      </div>
    </div>
  );
}
