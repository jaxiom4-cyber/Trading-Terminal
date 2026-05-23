"use client";

/**
 * useTickerQuote — per-symbol hook for the top ticker bar.
 *
 * When NEXT_PUBLIC_FINNHUB_KEY is set:
 *   - Polls Finnhub REST /quote every 10 seconds (works market hours AND after-hours)
 *   - changePct is `dp` from Finnhub — change vs previous close, the standard display
 *   - price is updated in real-time between polls via useMarketData (WS/mock)
 *
 * When no key is present:
 *   - Falls back entirely to useMarketData (mock generator)
 *
 * A single shared setInterval drives all symbol fetches — mounting multiple
 * pills does not create multiple polling loops.
 */

import { useEffect, useRef, useState } from "react";
import { useMarketData } from "@trading/market-data";
import type { SymbolId } from "@trading/types";

// ─── Config ───────────────────────────────────────────────────────────────────

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

const BASE            = "https://finnhub.io/api/v1";
const POLL_INTERVAL   = 10_000; // ms

/** Our SymbolId → Finnhub REST symbol */
const FINNHUB_REST_MAP: Record<string, string> = {
  SPY:       "SPY",
  QQQ:       "QQQ",
  DIA:       "DIA",
  IWM:       "IWM",
  "BTC-USD": "BINANCE:BTCUSDT",
  "ETH-USD": "BINANCE:ETHUSDT",
  "GBP-USD": "OANDA:GBP_USD",
  "EUR-USD": "OANDA:EUR_USD",
};

// ─── Module-level shared state ────────────────────────────────────────────────
// One cache + one interval shared across all hook instances, so six pills
// in the ticker result in exactly one setInterval and six parallel fetches.

export interface TickerSnapshot {
  price:     number;
  changePct: number; // vs previous close (Finnhub `dp` field)
  fetchedAt: number; // Date.now() when this was written
}

const cache     = new Map<string, TickerSnapshot>();
type Listener   = (snap: TickerSnapshot) => void;
const listeners = new Map<string, Set<Listener>>();

let sharedInterval: ReturnType<typeof setInterval> | null = null;
let mountCount = 0; // how many hook instances are alive

function notify(sym: string, snap: TickerSnapshot): void {
  listeners.get(sym)?.forEach((fn) => {
    try { fn(snap); } catch { /* ignore */ }
  });
}

function addListener(sym: string, fn: Listener): () => void {
  if (!listeners.has(sym)) listeners.set(sym, new Set());
  listeners.get(sym)!.add(fn);
  return () => listeners.get(sym)?.delete(fn);
}

interface FHQuote {
  c:  number; // current price
  d:  number; // absolute change
  dp: number; // percent change from previous close
  h:  number; // day high
  l:  number; // day low
  o:  number; // open
  pc: number; // previous close
  t?: number; // unix timestamp
}

async function fetchSymbol(ourSym: string, fhSym: string): Promise<void> {
  try {
    const res = await fetch(
      `${BASE}/quote?symbol=${encodeURIComponent(fhSym)}&token=${FINNHUB_KEY}`,
      { cache: "no-store" },
    );
    if (!res.ok) return;
    const data = (await res.json()) as FHQuote;

    // A response of `c: 0` means Finnhub has no data for this symbol
    if (!data.c || data.c === 0) return;

    const snap: TickerSnapshot = {
      price:     data.c,
      changePct: data.dp,
      fetchedAt: Date.now(),
    };
    cache.set(ourSym, snap);
    notify(ourSym, snap);
  } catch {
    // Network error — keep stale cache, don't notify
  }
}

async function pollAll(): Promise<void> {
  await Promise.allSettled(
    Object.entries(FINNHUB_REST_MAP).map(([ourSym, fhSym]) =>
      fetchSymbol(ourSym, fhSym),
    ),
  );
}

function startSharedPoller(): void {
  mountCount++;
  if (sharedInterval !== null) return; // already running

  // Immediate first fetch, then on schedule
  void pollAll();
  sharedInterval = setInterval(() => void pollAll(), POLL_INTERVAL);
}

function stopSharedPoller(): void {
  mountCount = Math.max(0, mountCount - 1);
  if (mountCount > 0) return; // other instances still alive

  if (sharedInterval !== null) {
    clearInterval(sharedInterval);
    sharedInterval = null;
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useTickerQuote(symbol: SymbolId): TickerSnapshot | null {
  const sym      = symbol as string;
  const liveQuote = useMarketData(symbol); // real-time price (WS or mock)

  // Initialise from cache synchronously so there's no flash of empty state
  const [restSnap, setRestSnap] = useState<TickerSnapshot | null>(
    () => cache.get(sym) ?? null,
  );
  const symRef = useRef(sym);
  symRef.current = sym;

  useEffect(() => {
    // No Finnhub key → nothing to poll; useMarketData fallback handles it
    if (!FINNHUB_KEY || !(sym in FINNHUB_REST_MAP)) return;

    startSharedPoller();

    // Subscribe to future updates for this specific symbol
    const unsub = addListener(sym, (snap) => {
      if (symRef.current === sym) setRestSnap(snap);
    });

    // Pick up any value that arrived between render and this effect
    const cached = cache.get(sym);
    if (cached && symRef.current === sym) setRestSnap(cached);

    return () => {
      unsub();
      stopSharedPoller();
    };
  }, [sym]);

  // ── Merge REST + live ──────────────────────────────────────────────────────
  // Priority:
  //   price     → live WS price (updates every tick) when available, else REST price
  //   changePct → REST dp (accurate vs previous close) when available, else WS changePct

  if (restSnap) {
    return {
      price:     liveQuote ? (liveQuote.last as number) : restSnap.price,
      changePct: restSnap.changePct,
      fetchedAt: restSnap.fetchedAt,
    };
  }

  // No REST data yet (key not set, or first fetch in-flight) — use live quote
  if (liveQuote) {
    return {
      price:     liveQuote.last as number,
      changePct: liveQuote.changePct,
      fetchedAt: 0,
    };
  }

  return null;
}
