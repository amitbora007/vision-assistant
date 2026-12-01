export interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

export interface StockResearchResult {
  symbol: string;
  companyName?: string;
  currency?: string;
  exchange?: string;
  source: string;
  candles: Candle[];
  sma20: Array<{ time: string; value: number }>;
  rsi14: number | null;
  latestClose: number | null;
  latestPrice?: number;
  change?: number;
  changePercent?: number;
  error?: string;
  disclaimer: string;
}

export interface FinnhubQuote {
  c?: number;
  d?: number;
  dp?: number;
  h?: number;
  l?: number;
  o?: number;
}

async function resolveSymbolAndName(input: string, finnhubKey?: string): Promise<{ symbol: string; name?: string }> {
  const cleaned = input.toUpperCase().trim().replace(/^\$/, "");

  // If already a standard US ticker or explicit exchange ticker (e.g. NVDA, RELIANCE.NS, ^NSEI)
  if (/^[A-Z0-9^.=-]{1,15}$/.test(cleaned) && (cleaned.includes(".") || cleaned.startsWith("^"))) {
    return { symbol: cleaned };
  }

  // 1. Try Finnhub Search first if key provided
  if (finnhubKey) {
    try {
      const searchRes = await fetch(
        `https://finnhub.io/api/v1/search?q=${encodeURIComponent(cleaned)}&token=${finnhubKey}`,
        { signal: AbortSignal.timeout(4_000) }
      );
      if (searchRes.ok) {
        const searchData = (await searchRes.json()) as {
          result?: Array<{ description?: string; symbol: string; type?: string }>;
        };
        const match = searchData.result?.find(
          (r) => !r.symbol.includes(".") && (r.type === "Common Stock" || r.type === "ETP" || !r.type)
        );
        if (match?.symbol) {
          return { symbol: match.symbol.toUpperCase(), name: match.description };
        }
      }
    } catch {
      // Graceful fallback
    }
  }

  // 2. Query Yahoo Finance Search (covers Indian stocks on NSE/BSE and global markets)
  try {
    const ySearchRes = await fetch(
      `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(cleaned)}`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(4_000),
      }
    );
    if (ySearchRes.ok) {
      const yData = (await ySearchRes.json()) as {
        quotes?: Array<{ symbol: string; shortname?: string; longname?: string; exchange?: string }>;
      };
      const quotes = yData.quotes || [];
      // Prefer Indian exchanges (NSI / BSE) or primary match
      const indianMatch = quotes.find((q) => q.exchange === "NSI" || q.exchange === "BSE");
      const best = indianMatch || quotes[0];
      if (best?.symbol) {
        return { symbol: best.symbol.toUpperCase(), name: best.shortname || best.longname };
      }
    }
  } catch {
    // Graceful fallback
  }

  return { symbol: cleaned };
}

export function computeSma(candles: Candle[], period = 20): Array<{ time: string; value: number }> {
  return candles
    .map((c, idx) => {
      if (idx < period - 1) return null;
      const slice = candles.slice(idx - period + 1, idx + 1);
      const avg = slice.reduce((acc, x) => acc + x.close, 0) / period;
      return { time: c.time, value: Number(avg.toFixed(2)) };
    })
    .filter((x): x is { time: string; value: number } => x !== null);
}

export function computeRsi(candles: Candle[], period = 14): number | null {
  if (candles.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = candles.length - period; i < candles.length; i++) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }
  if (losses === 0) return 100;
  const rs = gains / period / (losses / period);
  return Number((100 - 100 / (1 + rs)).toFixed(2));
}

// In-memory cache to prevent API rate limits (TTL: 60s)
const stockCache = new Map<string, { timestamp: number; data: StockResearchResult }>();
const CACHE_TTL_MS = 60_000;

async function fetchFromYahooFinance(symbol: string): Promise<StockResearchResult | null> {
  const cleanSym = symbol.trim().toUpperCase();
  const candidateSymbols = [cleanSym];
  if (!cleanSym.includes(".") && !cleanSym.startsWith("^")) {
    candidateSymbols.push(`${cleanSym}.NS`, `${cleanSym}.BO`);
  }

  for (const sym of candidateSymbols) {
    try {
      const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=3mo&interval=1d`;
      const res = await fetch(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        },
        signal: AbortSignal.timeout(7_000),
      });
      if (!res.ok) continue;

      const data = await res.json();
      const result = data.chart?.result?.[0];
      if (!result) continue;

      const meta = result.meta;
      const timestamps: number[] = result.timestamp || [];
      const quote = result.indicators?.quote?.[0] || {};
      const candles: Candle[] = [];

      for (let i = 0; i < timestamps.length; i++) {
        const o = quote.open?.[i];
        const h = quote.high?.[i];
        const l = quote.low?.[i];
        const c = quote.close?.[i];
        if (o != null && h != null && l != null && c != null) {
          candles.push({
            time: new Date(timestamps[i] * 1000).toISOString().slice(0, 10),
            open: Number(o.toFixed(2)),
            high: Number(h.toFixed(2)),
            low: Number(l.toFixed(2)),
            close: Number(c.toFixed(2)),
          });
        }
      }

      if (candles.length === 0) continue;

      const latestPrice = meta.regularMarketPrice ?? candles.at(-1)?.close ?? null;
      const sma20 = computeSma(candles, 20);
      const rsi14 = computeRsi(candles, 14);

      return {
        symbol: meta.symbol || sym,
        companyName: meta.shortName || meta.longName || undefined,
        currency: meta.currency || (sym.endsWith(".NS") || sym.endsWith(".BO") ? "INR" : "USD"),
        exchange:
          meta.fullExchangeName ||
          meta.exchangeName ||
          (sym.endsWith(".NS") ? "NSE" : sym.endsWith(".BO") ? "BSE" : undefined),
        source: "yahoo",
        candles,
        sma20,
        rsi14,
        latestClose: latestPrice,
        latestPrice: latestPrice ?? undefined,
        change: meta.fulldayChange ?? undefined,
        changePercent: meta.regularMarketChangePercent ?? meta.fulldayChangePercent ?? undefined,
        disclaimer: "Research only, not financial advice.",
      };
    } catch (err) {
      console.warn(`[YahooFinance] Failed fetching ${sym}:`, err);
    }
  }

  return null;
}

export async function fetchStockResearch(symbolInput: string): Promise<StockResearchResult> {
  const finnhubKey = process.env.FINNHUB_API_KEY;
  const massiveKey = process.env.MASSIVE_API_KEY;

  const { symbol, name: companyName } = await resolveSymbolAndName(symbolInput, finnhubKey);

  const cached = stockCache.get(symbol);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  // If explicitly Indian stock (.NS or .BO) or Index (^NSEI, ^BSESN), use Yahoo Finance directly
  if (symbol.endsWith(".NS") || symbol.endsWith(".BO") || symbol.startsWith("^")) {
    const yahooResult = await fetchFromYahooFinance(symbol);
    if (yahooResult && yahooResult.candles.length > 0) {
      if (companyName && !yahooResult.companyName) yahooResult.companyName = companyName;
      stockCache.set(symbol, { timestamp: Date.now(), data: yahooResult });
      return yahooResult;
    }
  }

  let candles: Candle[] = [];
  let source = "none";
  let realTimeQuote: FinnhubQuote | null = null;

  // 1. Try Finnhub for US symbols
  if (finnhubKey) {
    try {
      const now = Math.floor(Date.now() / 1000);
      const from = now - 120 * 86400;

      const [candleRes, quoteRes] = await Promise.all([
        fetch(
          `https://finnhub.io/api/v1/stock/candle?symbol=${encodeURIComponent(symbol)}&resolution=D&from=${from}&to=${now}&token=${finnhubKey}`,
          { signal: AbortSignal.timeout(8_000) }
        ).catch(() => null),
        fetch(
          `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${finnhubKey}`,
          { signal: AbortSignal.timeout(5_000) }
        ).catch(() => null),
      ]);

      if (quoteRes && quoteRes.ok) {
        const qJson = (await quoteRes.json().catch(() => null)) as FinnhubQuote | null;
        if (qJson) {
          realTimeQuote = qJson;
        }
      }

      if (candleRes && candleRes.ok) {
        const data = (await candleRes.json()) as {
          s?: string;
          t?: number[];
          o?: number[];
          h?: number[];
          l?: number[];
          c?: number[];
        };
        if (data.s === "ok" && data.t && data.o && data.h && data.l && data.c && data.t.length > 0) {
          source = "finnhub";
          candles = data.t.map((ts, i) => ({
            time: new Date(ts * 1000).toISOString().slice(0, 10),
            open: data.o![i],
            high: data.h![i],
            low: data.l![i],
            close: data.c![i],
          }));
        }
      }
    } catch (err) {
      console.warn(`[StockService] Finnhub error for ${symbol}:`, err);
    }
  }

  // 2. Fallback to Massive (Polygon.io) for US symbols
  if (candles.length === 0 && massiveKey) {
    try {
      const end = new Date().toISOString().slice(0, 10);
      const start = new Date(Date.now() - 120 * 86400_000).toISOString().slice(0, 10);
      const res = await fetch(
        `https://api.polygon.io/v2/aggs/ticker/${encodeURIComponent(symbol)}/range/1/day/${start}/${end}?adjusted=true&sort=asc&apiKey=${massiveKey}`,
        { signal: AbortSignal.timeout(8_000) }
      );
      if (res.ok) {
        const data = (await res.json()) as { results?: Array<{ t: number; o: number; h: number; l: number; c: number }> };
        if (data.results?.length) {
          source = "massive";
          candles = data.results.map((r) => ({
            time: new Date(r.t).toISOString().slice(0, 10),
            open: r.o,
            high: r.h,
            low: r.l,
            close: r.c,
          }));
        }
      }
    } catch (err) {
      console.warn(`[StockService] Polygon error for ${symbol}:`, err);
    }
  }

  // 3. Fallback to Yahoo Finance (covers Indian stocks like RELIANCE, TCS and international stocks)
  if (candles.length === 0) {
    const yahooResult = await fetchFromYahooFinance(symbol);
    if (yahooResult && yahooResult.candles.length > 0) {
      if (companyName && !yahooResult.companyName) yahooResult.companyName = companyName;
      stockCache.set(symbol, { timestamp: Date.now(), data: yahooResult });
      return yahooResult;
    }
  }

  const latestClose = realTimeQuote?.c ?? candles.at(-1)?.close ?? null;
  const sma20 = computeSma(candles, 20);
  const rsi14 = computeRsi(candles, 14);

  const result: StockResearchResult = {
    symbol,
    companyName: companyName ?? undefined,
    currency: "USD",
    source,
    candles,
    sma20,
    rsi14,
    latestClose,
    latestPrice: realTimeQuote?.c ?? latestClose ?? undefined,
    change: realTimeQuote?.d ?? undefined,
    changePercent: realTimeQuote?.dp ?? undefined,
    disclaimer: "Research only, not financial advice.",
  };

  if (candles.length === 0 && !realTimeQuote?.c) {
    result.error = `Unable to retrieve market candles for ${symbol}. Please ensure ticker symbol or company name is valid.`;
  } else {
    stockCache.set(symbol, { timestamp: Date.now(), data: result });
  }

  return result;
}
