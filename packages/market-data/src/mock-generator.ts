/**
 * Mock market-data generator.
 *
 * Emits realistic quote ticks for 20 symbols at configurable intervals.
 * Price movements use a geometric Brownian motion model with per-symbol
 * volatility and realistic bid/ask spread characteristics.
 */

import type { Quote, Trade, TickMessage, SymbolId } from "@trading/types";
import { symbolId, epochMs, price, quantity, seqNum } from "@trading/types";

export const MOCK_SYMBOLS: readonly SymbolId[] = [
  // US Equities
  "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA",
  "NVDA", "META", "NFLX", "JPM", "GS", "BAC", "AMD",
  // US Index ETFs
  "SPY", "QQQ", "DIA", "IWM",
  // Global Indices
  "FTSE", "DAX", "CAC", "NIKKEI", "HSI",
  // Crypto
  "BTC-USD", "ETH-USD",
  // FX
  "GBP-USD", "EUR-USD",
  // Commodities
  "GOLD", "OIL",
].map((s) => symbolId(s)) as SymbolId[];

interface SymbolSpec {
  basePrice: number;
  volatility: number;   // daily vol, e.g. 0.02 = 2%
  spreadBps: number;    // typical bid/ask spread in basis points
  avgVolume: number;    // avg trade size
}

// Reference prices — May 2025 (Finnhub live data overrides these when connected)
const SYMBOL_SPECS: Readonly<Record<string, SymbolSpec>> = {
  AAPL:    { basePrice: 210.00,   volatility: 0.018, spreadBps: 1,   avgVolume: 500 },
  MSFT:    { basePrice: 450.00,   volatility: 0.016, spreadBps: 1,   avgVolume: 300 },
  GOOGL:   { basePrice: 175.00,   volatility: 0.020, spreadBps: 1,   avgVolume: 200 },
  AMZN:    { basePrice: 190.00,   volatility: 0.022, spreadBps: 1,   avgVolume: 400 },
  TSLA:    { basePrice: 265.00,   volatility: 0.045, spreadBps: 2,   avgVolume: 800 },
  NVDA:    { basePrice: 135.00,   volatility: 0.038, spreadBps: 2,   avgVolume: 600 },
  META:    { basePrice: 600.00,   volatility: 0.025, spreadBps: 1,   avgVolume: 350 },
  NFLX:    { basePrice: 1100.00,  volatility: 0.030, spreadBps: 2,   avgVolume: 150 },
  SPY:     { basePrice: 530.00,   volatility: 0.010, spreadBps: 1,   avgVolume: 2000 },
  QQQ:     { basePrice: 465.00,   volatility: 0.012, spreadBps: 1,   avgVolume: 1500 },
  DIA:     { basePrice: 410.00,   volatility: 0.009, spreadBps: 1,   avgVolume: 800 },
  IWM:     { basePrice: 210.00,   volatility: 0.014, spreadBps: 1,   avgVolume: 1200 },
  FTSE:    { basePrice: 8650.00,  volatility: 0.008, spreadBps: 3,   avgVolume: 500 },
  DAX:     { basePrice: 23500.00, volatility: 0.010, spreadBps: 3,   avgVolume: 300 },
  CAC:     { basePrice: 7700.00,  volatility: 0.009, spreadBps: 3,   avgVolume: 250 },
  NIKKEI:  { basePrice: 37500.00, volatility: 0.012, spreadBps: 4,   avgVolume: 400 },
  HSI:     { basePrice: 23500.00, volatility: 0.015, spreadBps: 5,   avgVolume: 300 },
  "BTC-USD": { basePrice: 100000, volatility: 0.055, spreadBps: 5,   avgVolume: 0.5 },
  "ETH-USD": { basePrice: 2400,   volatility: 0.060, spreadBps: 8,   avgVolume: 2 },
  "GBP-USD": { basePrice: 1.3400, volatility: 0.005, spreadBps: 3,   avgVolume: 100000 },
  "EUR-USD": { basePrice: 1.1200, volatility: 0.004, spreadBps: 2,   avgVolume: 100000 },
  GOLD:    { basePrice: 3300.00,  volatility: 0.012, spreadBps: 4,   avgVolume: 10 },
  OIL:     { basePrice: 63.00,    volatility: 0.025, spreadBps: 5,   avgVolume: 50 },
  JPM:     { basePrice: 250.00,   volatility: 0.018, spreadBps: 1,   avgVolume: 400 },
  GS:      { basePrice: 580.00,   volatility: 0.020, spreadBps: 2,   avgVolume: 200 },
  BAC:     { basePrice: 42.00,    volatility: 0.022, spreadBps: 1,   avgVolume: 1000 },
  AMD:     { basePrice: 115.00,   volatility: 0.040, spreadBps: 2,   avgVolume: 700 },
};

/**
 * Seeded LCG random — stable per symbol+day so initial state doesn't
 * change on every page refresh. Same algorithm as useHistoricalData.ts.
 */
function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 0xffffffff;
  };
}

function symbolSeed(sym: string): number {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  return sym.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 31 + dayOfYear;
}

/** Pseudo-normal using Box-Muller */
function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

interface SymbolState {
  currentPrice: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  vwap: number;
  vwapVolume: number;
  seq: number;
  tradeSeq: number;
}

type TickListener = (tick: TickMessage) => void;

export class MockDataGenerator {
  private readonly state = new Map<string, SymbolState>();
  private readonly listeners = new Set<TickListener>();
  private intervalId: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly intervalMs: number = 100) {
    for (const sym of MOCK_SYMBOLS) {
      const spec = SYMBOL_SPECS[sym];
      if (!spec) continue;

      // Seed by symbol + calendar day so the opening state is stable
      // across page refreshes but shifts naturally each new trading day.
      const rand = seededRand(symbolSeed(sym));
      const intradayMove = (rand() * 2 - 1) * spec.volatility * spec.basePrice;
      const open = spec.basePrice;
      const currentPrice = Math.max(0.01, open + intradayMove);
      const high = Math.max(open, currentPrice) * (1 + rand() * 0.003);
      const low = Math.min(open, currentPrice) * (1 - rand() * 0.003);
      const volume = Math.round(spec.avgVolume * 1000 * (0.5 + rand()));

      this.state.set(sym, {
        currentPrice,
        open,
        high,
        low,
        volume,
        vwap: (open + currentPrice) / 2,
        vwapVolume: volume,
        seq: 0,
        tradeSeq: 0,
      });
    }
  }

  /** Register a callback that receives every emitted TickMessage */
  addListener(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.intervalId !== null) return;
    this.intervalId = setInterval(() => this.tick(), this.intervalMs);
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  private tick(): void {
    const now = epochMs(Date.now());

    for (const sym of MOCK_SYMBOLS) {
      const spec = SYMBOL_SPECS[sym];
      const st = this.state.get(sym);
      if (!spec || !st) continue;

      // Geometric Brownian Motion step scaled to tick interval
      const dt = this.intervalMs / (252 * 6.5 * 3600 * 1000);
      const drift = 0; // zero drift for simulation
      const dW = randn() * Math.sqrt(dt);
      const dPrice = st.currentPrice * (drift * dt + spec.volatility * dW);
      const newPrice = Math.max(0.01, st.currentPrice + dPrice);

      // Spread
      const halfSpread = (newPrice * spec.spreadBps) / 20000;
      const bid = newPrice - halfSpread;
      const ask = newPrice + halfSpread;

      // Simulated trade size with log-normal distribution
      const tradeSize = Math.max(
        1,
        Math.round(spec.avgVolume * Math.exp(0.5 * randn())),
      );

      st.currentPrice = newPrice;
      st.high = Math.max(st.high, newPrice);
      st.low = Math.min(st.low, newPrice);
      st.volume += tradeSize;
      st.vwapVolume += tradeSize;
      st.vwap = (st.vwap * (st.vwapVolume - tradeSize) + newPrice * tradeSize) / st.vwapVolume;
      st.seq++;
      st.tradeSeq++;

      const changeAbs = newPrice - st.open;
      const changePct = (changeAbs / st.open) * 100;

      // Bid/ask sizes
      const bidSz = Math.round(spec.avgVolume * (0.5 + Math.random()));
      const askSz = Math.round(spec.avgVolume * (0.5 + Math.random()));

      const quote: Quote = {
        symbol: sym,
        bid: price(bid),
        ask: price(ask),
        bidSize: quantity(bidSz),
        askSize: quantity(askSz),
        last: price(newPrice),
        lastSize: quantity(tradeSize),
        open: price(st.open),
        high: price(st.high),
        low: price(st.low),
        close: price(st.open),
        volume: quantity(st.volume),
        vwap: price(st.vwap),
        changeAbs,
        changePct,
        timestamp: now,
        seq: seqNum(st.seq),
      };

      this.emit({ type: "quote", data: quote });

      // Emit a trade tick ~40% of the time.
      // Price is bid or ask (not mid) so consecutive trades visibly
      // differ by one spread-width, matching realistic tape behaviour.
      // Timestamp uses a fresh Date.now() call so each trade gets the
      // exact wall-clock millisecond it was generated, not the shared
      // `now` that was captured at the top of the loop.
      if (Math.random() < 0.4) {
        const side: "buy" | "sell" = Math.random() > 0.5 ? "buy" : "sell";
        const tradePrice = side === "buy" ? ask : bid;
        const trade: Trade = {
          symbol: sym,
          price: price(tradePrice),
          size: quantity(tradeSize),
          side,
          timestamp: epochMs(Date.now()),
          seq: seqNum(st.tradeSeq),
          tradeId: `mock-${sym}-${st.tradeSeq}`,
        };
        this.emit({ type: "trade", data: trade });
      }
    }

    // Heartbeat every ~5 seconds (50 ticks at 100ms)
    if (Date.now() % 5000 < this.intervalMs) {
      this.emit({ type: "heartbeat", ts: now });
    }
  }

  private emit(tick: TickMessage): void {
    for (const listener of this.listeners) {
      try {
        listener(tick);
      } catch {
        // Isolate listener errors
      }
    }
  }

  /** Get current snapshot for a symbol (for initial render) */
  getSnapshot(sym: SymbolId): Quote | null {
    const spec = SYMBOL_SPECS[sym];
    const st = this.state.get(sym);
    if (!spec || !st) return null;

    const halfSpread = (st.currentPrice * spec.spreadBps) / 20000;
    const changeAbs = st.currentPrice - st.open;
    const changePct = (changeAbs / st.open) * 100;

    return {
      symbol: sym,
      bid: price(st.currentPrice - halfSpread),
      ask: price(st.currentPrice + halfSpread),
      bidSize: quantity(spec.avgVolume),
      askSize: quantity(spec.avgVolume),
      last: price(st.currentPrice),
      lastSize: quantity(spec.avgVolume),
      open: price(st.open),
      high: price(st.high),
      low: price(st.low),
      close: price(st.open),
      volume: quantity(st.volume),
      vwap: price(st.vwap),
      changeAbs,
      changePct,
      timestamp: epochMs(Date.now()),
      seq: seqNum(st.seq),
    };
  }
}

/** Module-level singleton */
let _instance: MockDataGenerator | null = null;

export function getMockGenerator(): MockDataGenerator {
  if (_instance === null) {
    _instance = new MockDataGenerator(100);
  }
  return _instance;
}
