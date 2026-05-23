"use client";

import { useEffect, useState } from "react";
import type { SymbolId } from "@trading/types";

// ─── Static fallbacks ─────────────────────────────────────────────────────────
// Used for symbols not supported on Finnhub free tier and as initial values
// while the live fetch is in progress.

const STATIC_YTD: Record<string, number> = {
  // Stocks (overridden by live Finnhub data when available)
  AAPL:      +11.9,
  MSFT:      -15.3,
  GOOGL:      +5.8,
  AMZN:      +14.4,
  TSLA:      -11.7,
  NVDA:      +20.0,
  META:       -6.5,
  NFLX:      +25.7,
  JPM:        -6.7,
  GS:         +7.9,
  BAC:       +28.8,
  AMD:       +96.6,
  // ETFs (overridden by live Finnhub data)
  SPY:        +7.6,
  QQQ:       +13.3,
  DIA:        +4.0,
  IWM:       +13.3,
  // Global Indices — mock only (not on Finnhub free tier)
  FTSE:      +22.8,
  DAX:        -3.2,
  CAC:        -2.2,
  NIKKEI:    +18.2,
  HSI:        +4.4,
  // Crypto (overridden by live Finnhub data)
  "BTC-USD":  -9.8,
  "ETH-USD": -28.7,
  // FX (overridden by live Finnhub data)
  "GBP-USD":  +4.5,
  "EUR-USD":  -1.0,
  // Commodities — mock only (not on Finnhub free tier)
  GOLD:       +9.8,
  OIL:        -6.0,
};

// ─── Finnhub symbol mapping (same as ProChart/useHistoricalData) ──────────────

type ApiType = "stock" | "crypto" | "forex";

const FINNHUB_YTD_MAP: Record<string, { apiType: ApiType; sym: string }> = {
  AAPL:      { apiType: "stock",  sym: "AAPL" },
  MSFT:      { apiType: "stock",  sym: "MSFT" },
  GOOGL:     { apiType: "stock",  sym: "GOOGL" },
  AMZN:      { apiType: "stock",  sym: "AMZN" },
  TSLA:      { apiType: "stock",  sym: "TSLA" },
  NVDA:      { apiType: "stock",  sym: "NVDA" },
  META:      { apiType: "stock",  sym: "META" },
  NFLX:      { apiType: "stock",  sym: "NFLX" },
  JPM:       { apiType: "stock",  sym: "JPM" },
  GS:        { apiType: "stock",  sym: "GS" },
  BAC:       { apiType: "stock",  sym: "BAC" },
  AMD:       { apiType: "stock",  sym: "AMD" },
  SPY:       { apiType: "stock",  sym: "SPY" },
  QQQ:       { apiType: "stock",  sym: "QQQ" },
  DIA:       { apiType: "stock",  sym: "DIA" },
  IWM:       { apiType: "stock",  sym: "IWM" },
  "BTC-USD": { apiType: "crypto", sym: "BINANCE:BTCUSDT" },
  "ETH-USD": { apiType: "crypto", sym: "BINANCE:ETHUSDT" },
  "GBP-USD": { apiType: "forex",  sym: "OANDA:GBP_USD" },
  "EUR-USD": { apiType: "forex",  sym: "OANDA:EUR_USD" },
};

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

// ─── Live YTD cache — module-level so all hook instances share one fetch ─────

const liveYTD      = new Map<string, number>(); // symbol → verified YTD %
const queued       = new Set<string>();          // symbols enqueued or done
const listeners    = new Set<() => void>();      // hook instances to notify
const fetchQueue:  string[] = [];

let processingQueue = false;

function notifyAll(): void {
  for (const fn of listeners) fn();
}

// ─── Finnhub YTD fetcher ──────────────────────────────────────────────────────

interface FinnhubCandle {
  c: number[]; o: number[]; s: string;
}

async function fetchYTDForSymbol(symbol: string): Promise<number | null> {
  const mapping = FINNHUB_YTD_MAP[symbol];
  if (!mapping || !FINNHUB_KEY) return null;

  const now       = Math.floor(Date.now() / 1000);
  const yearStart = Math.floor(new Date(new Date().getFullYear(), 0, 1).getTime() / 1000);
  // Fetch from Jan 1 to today with daily resolution — gives first open (year-open) and last close (current)
  const params = `symbol=${encodeURIComponent(mapping.sym)}&resolution=D&from=${yearStart}&to=${now}&token=${FINNHUB_KEY}`;
  const base   = "https://finnhub.io/api/v1";

  let url: string;
  switch (mapping.apiType) {
    case "stock":  url = `${base}/stock/candle?${params}`;  break;
    case "crypto": url = `${base}/crypto/candle?${params}`; break;
    case "forex":  url = `${base}/forex/candle?${params}`;  break;
  }

  try {
    const res = await fetch(url!);
    if (!res.ok) return null;
    const data = (await res.json()) as FinnhubCandle;
    if (data.s !== "ok" || !data.o?.length || !data.c?.length) return null;

    const yearOpen    = data.o[0]!;                     // first trading day open
    const latestClose = data.c[data.c.length - 1]!;    // most recent close
    if (yearOpen <= 0) return null;

    return ((latestClose - yearOpen) / yearOpen) * 100;
  } catch {
    return null;
  }
}

async function processQueue(): Promise<void> {
  if (processingQueue) return;
  processingQueue = true;

  while (fetchQueue.length > 0) {
    const sym = fetchQueue.shift()!;
    if (liveYTD.has(sym)) continue; // another instance already fetched it

    const ytd = await fetchYTDForSymbol(sym);
    if (ytd !== null) {
      liveYTD.set(sym, ytd);
      notifyAll();
    }

    // Space calls to stay within Finnhub free tier (60 req/min = 1/sec)
    // 1.2 s between calls → max 50 req/min → comfortable margin
    if (fetchQueue.length > 0) {
      await new Promise<void>((r) => setTimeout(r, 1200));
    }
  }

  processingQueue = false;
}

function enqueue(symbol: string): void {
  if (queued.has(symbol) || !FINNHUB_YTD_MAP[symbol] || !FINNHUB_KEY) return;
  queued.add(symbol);
  fetchQueue.push(symbol);
  void processQueue();
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useYTDData(symbol: SymbolId): number | null {
  const [, bump] = useState(0);

  useEffect(() => {
    // Subscribe to live updates
    const listener = () => bump((n) => n + 1);
    listeners.add(listener);

    // Kick off Finnhub fetch if not done yet
    enqueue(symbol as string);

    return () => { listeners.delete(listener); };
  }, [symbol]);

  const sym = symbol as string;
  // Return live Finnhub-computed value if available, else static fallback
  return liveYTD.get(sym) ?? STATIC_YTD[sym] ?? null;
}
