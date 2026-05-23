"use client";

import { useEffect, useState } from "react";
import type { SymbolId } from "@trading/types";

export interface DailyBar {
  label: string;   // "Mon", "Tue" etc.
  close: number;
  open: number;
  high: number;
  low: number;
}

// ── Finnhub symbol mapping ────────────────────────────────────────────────

type ApiType = "stock" | "crypto" | "forex";

interface FinnhubMapping {
  apiType: ApiType;
  finnhubSymbol: string;
}

const FINNHUB_MAP: Record<string, FinnhubMapping> = {
  AAPL:      { apiType: "stock",  finnhubSymbol: "AAPL" },
  MSFT:      { apiType: "stock",  finnhubSymbol: "MSFT" },
  GOOGL:     { apiType: "stock",  finnhubSymbol: "GOOGL" },
  AMZN:      { apiType: "stock",  finnhubSymbol: "AMZN" },
  TSLA:      { apiType: "stock",  finnhubSymbol: "TSLA" },
  NVDA:      { apiType: "stock",  finnhubSymbol: "NVDA" },
  META:      { apiType: "stock",  finnhubSymbol: "META" },
  NFLX:      { apiType: "stock",  finnhubSymbol: "NFLX" },
  JPM:       { apiType: "stock",  finnhubSymbol: "JPM" },
  GS:        { apiType: "stock",  finnhubSymbol: "GS" },
  BAC:       { apiType: "stock",  finnhubSymbol: "BAC" },
  AMD:       { apiType: "stock",  finnhubSymbol: "AMD" },
  SPY:       { apiType: "stock",  finnhubSymbol: "SPY" },
  QQQ:       { apiType: "stock",  finnhubSymbol: "QQQ" },
  DIA:       { apiType: "stock",  finnhubSymbol: "DIA" },
  IWM:       { apiType: "stock",  finnhubSymbol: "IWM" },
  "BTC-USD": { apiType: "crypto", finnhubSymbol: "BINANCE:BTCUSDT" },
  "ETH-USD": { apiType: "crypto", finnhubSymbol: "BINANCE:ETHUSDT" },
  "GBP-USD": { apiType: "forex",  finnhubSymbol: "OANDA:GBP_USD" },
  "EUR-USD": { apiType: "forex",  finnhubSymbol: "OANDA:EUR_USD" },
};

// ── Mock base specs for unsupported symbols ───────────────────────────────

// Reference prices — May 2025 (Finnhub live data overrides for supported symbols)
const MOCK_SPECS: Record<string, { price: number; vol: number }> = {
  // US Stocks
  AAPL:      { price: 210.00,  vol: 0.018 },
  MSFT:      { price: 450.00,  vol: 0.016 },
  GOOGL:     { price: 175.00,  vol: 0.020 },
  AMZN:      { price: 190.00,  vol: 0.022 },
  TSLA:      { price: 265.00,  vol: 0.045 },
  NVDA:      { price: 135.00,  vol: 0.038 },
  META:      { price: 600.00,  vol: 0.025 },
  NFLX:      { price: 1100.00, vol: 0.030 },
  JPM:       { price: 250.00,  vol: 0.018 },
  GS:        { price: 580.00,  vol: 0.020 },
  BAC:       { price: 42.00,   vol: 0.022 },
  AMD:       { price: 115.00,  vol: 0.040 },
  // ETFs
  SPY:       { price: 530.00,  vol: 0.010 },
  QQQ:       { price: 465.00,  vol: 0.012 },
  DIA:       { price: 410.00,  vol: 0.009 },
  IWM:       { price: 210.00,  vol: 0.014 },
  // Global Indices (mock only — not on Finnhub free tier)
  FTSE:      { price: 8650,    vol: 0.008 },
  DAX:       { price: 23500,   vol: 0.010 },
  CAC:       { price: 7700,    vol: 0.009 },
  NIKKEI:    { price: 37500,   vol: 0.012 },
  HSI:       { price: 23500,   vol: 0.015 },
  // Crypto
  "BTC-USD": { price: 100000,  vol: 0.055 },
  "ETH-USD": { price: 2400,    vol: 0.060 },
  // FX
  "GBP-USD": { price: 1.3400,  vol: 0.005 },
  "EUR-USD": { price: 1.1200,  vol: 0.004 },
  // Commodities (mock only — not on Finnhub free tier)
  GOLD:      { price: 3300,    vol: 0.012 },
  OIL:       { price: 63.00,   vol: 0.025 },
};

// Seeded random — stable per symbol+day so chart doesn't flicker on re-render
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 0xffffffff;
  };
}

function generateMockBars(symbol: string): DailyBar[] {
  const spec = MOCK_SPECS[symbol];
  if (!spec) return [];

  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  const seed =
    symbol.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 31 + dayOfYear;
  const rand = seededRand(seed);

  const bars: DailyBar[] = [];
  let price = spec.price;

  // Walk backwards from today collecting 5 trading days (skip Sat=6, Sun=0)
  const days: DailyBar[] = [];
  let cursor = new Date(now);

  while (days.length < 5) {
    cursor.setDate(cursor.getDate() - 1);
    const dow = cursor.getDay();
    if (dow === 0 || dow === 6) continue; // skip weekend

    const dayMove = (rand() * 2 - 1) * spec.vol * price;
    const close = Math.max(0.01, price + dayMove);
    const open  = price;
    const high  = Math.max(open, close) * (1 + rand() * 0.005);
    const low   = Math.min(open, close) * (1 - rand() * 0.005);
    const label = cursor.toLocaleDateString("en-US", { weekday: "short" });
    days.unshift({ label, open, close, high, low });
    price = close;
  }

  return days;
}

// ── Finnhub candle response ───────────────────────────────────────────────

interface FinnhubCandle {
  c: number[];
  h: number[];
  l: number[];
  o: number[];
  t: number[];
  s: string;
}

function buildUrl(mapping: FinnhubMapping, from: number, to: number, key: string): string {
  const base = "https://finnhub.io/api/v1";
  const params = `symbol=${encodeURIComponent(mapping.finnhubSymbol)}&resolution=D&from=${from}&to=${to}&token=${key}`;
  switch (mapping.apiType) {
    case "stock":  return `${base}/stock/candle?${params}`;
    case "crypto": return `${base}/crypto/candle?${params}`;
    case "forex":  return `${base}/forex/candle?${params}`;
  }
}

async function fetchFinnhubBars(
  mapping: FinnhubMapping,
  key: string,
): Promise<DailyBar[] | null> {
  const to   = Math.floor(Date.now() / 1000);
  const from = to - 10 * 24 * 60 * 60; // 10 days back → guarantees 5 trading days

  try {
    const res  = await fetch(buildUrl(mapping, from, to, key));
    if (!res.ok) return null;
    const data = (await res.json()) as FinnhubCandle;
    if (data.s !== "ok" || !data.c || data.c.length === 0) return null;

    // Take last 5 bars
    const slice = data.c.slice(-5);
    const sliceT = data.t.slice(-5);
    const sliceO = data.o.slice(-5);
    const sliceH = data.h.slice(-5);
    const sliceL = data.l.slice(-5);

    return slice.map((close, i) => ({
      label: new Date((sliceT[i] ?? 0) * 1000).toLocaleDateString("en-US", {
        weekday: "short",
      }),
      close,
      open:  sliceO[i] ?? close,
      high:  sliceH[i] ?? close,
      low:   sliceL[i] ?? close,
    }));
  } catch {
    return null;
  }
}

// ── Public hook ───────────────────────────────────────────────────────────

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

export function useHistoricalData(symbol: SymbolId): {
  bars: DailyBar[];
  loading: boolean;
} {
  const [bars, setBars] = useState<DailyBar[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const mapping = FINNHUB_MAP[symbol as string];

    const mock = generateMockBars(symbol as string);

    if (mapping && FINNHUB_KEY) {
      // Show mock immediately, then replace with real data if available
      setBars(mock);
      setLoading(false);

      void fetchFinnhubBars(mapping, FINNHUB_KEY).then((result) => {
        if (cancelled) return;
        if (result && result.length >= 2) setBars(result);
      });
    } else {
      setBars(mock);
      setLoading(false);
    }

    return () => { cancelled = true; };
  }, [symbol]);

  return { bars, loading };
}
