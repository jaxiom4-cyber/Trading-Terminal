/**
 * FinnhubClient — real-time WebSocket adapter for Finnhub.io (free tier).
 *
 * Covers: US stocks, US ETFs, crypto (Binance), forex (OANDA).
 * Unsupported on free tier (served by mock): FTSE, DAX, CAC, NIKKEI, HSI, GOLD, OIL.
 *
 * Finnhub sends trade ticks; we build Quote objects from them by:
 *  - Tracking open/high/low/volume/vwap per symbol in session state
 *  - Estimating bid/ask with a per-asset-class half-spread
 */

import type { Quote, Trade, TickMessage, SymbolId } from "@trading/types";
import { epochMs, price, quantity, seqNum } from "@trading/types";

/** Our symbol ID → Finnhub wire symbol */
const TO_FINNHUB: Readonly<Record<string, string>> = {
  AAPL:      "AAPL",
  MSFT:      "MSFT",
  GOOGL:     "GOOGL",
  AMZN:      "AMZN",
  TSLA:      "TSLA",
  NVDA:      "NVDA",
  META:      "META",
  NFLX:      "NFLX",
  JPM:       "JPM",
  GS:        "GS",
  BAC:       "BAC",
  AMD:       "AMD",
  SPY:       "SPY",
  QQQ:       "QQQ",
  DIA:       "DIA",
  IWM:       "IWM",
  "BTC-USD": "BINANCE:BTCUSDT",
  "ETH-USD": "BINANCE:ETHUSDT",
  "GBP-USD": "OANDA:GBP_USD",
  "EUR-USD": "OANDA:EUR_USD",
};

/** Reverse: Finnhub wire symbol → our SymbolId string */
const FROM_FINNHUB: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(TO_FINNHUB).map(([ours, theirs]) => [theirs, ours]),
);

/** Symbols NOT available on Finnhub free tier — served by mock generator */
export const FINNHUB_MOCK_SYMBOLS = new Set<string>([
  "FTSE", "DAX", "CAC", "NIKKEI", "HSI", "GOLD", "OIL",
]);

export function isFinnhubSupported(sym: string): boolean {
  return sym in TO_FINNHUB;
}

/** Half-spread in basis points per asset class */
const SPREAD_BPS: Readonly<Record<string, number>> = {
  "BTC-USD": 5,
  "ETH-USD": 8,
  "GBP-USD": 2,
  "EUR-USD": 2,
};

function halfSpreadFor(sym: string, lastPrice: number): number {
  const bps = SPREAD_BPS[sym] ?? 1;
  return (lastPrice * bps) / 20_000;
}

interface SymbolState {
  open: number;
  high: number;
  low: number;
  volume: number;
  vwapNumer: number; // price * volume accumulator
  seq: number;
}

interface FinnhubTrade {
  p: number; // price
  s: string; // finnhub symbol
  t: number; // timestamp ms
  v: number; // volume
}

interface FinnhubWireMessage {
  type: string;
  data?: FinnhubTrade[];
}

type TickHandler = (msg: TickMessage) => void;

export class FinnhubClient {
  private ws: WebSocket | null = null;
  private readonly symbolState = new Map<string, SymbolState>();
  private readonly listeners = new Set<TickHandler>();
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  constructor(private readonly apiKey: string) {}

  start(): void {
    this.active = true;
    this.connect();
  }

  stop(): void {
    this.active = false;
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  addListener(handler: TickHandler): () => void {
    this.listeners.add(handler);
    return () => this.listeners.delete(handler);
  }

  private connect(): void {
    try {
      this.ws = new WebSocket(
        `wss://ws.finnhub.io?token=${this.apiKey}`,
      );
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      for (const finnhubSym of Object.values(TO_FINNHUB)) {
        this.ws?.send(JSON.stringify({ type: "subscribe", symbol: finnhubSym }));
      }
    };

    this.ws.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as FinnhubWireMessage;
        if (msg.type === "trade" && Array.isArray(msg.data)) {
          for (const trade of msg.data) {
            this.handleTrade(trade);
          }
        }
      } catch {
        // Ignore malformed frames
      }
    };

    this.ws.onclose = () => {
      if (this.active) this.scheduleReconnect();
    };

    this.ws.onerror = () => {
      this.ws?.close();
    };
  }

  private scheduleReconnect(): void {
    this.reconnectTimeout = setTimeout(() => this.connect(), 5_000);
  }

  private handleTrade(trade: FinnhubTrade): void {
    const ourSym = FROM_FINNHUB[trade.s];
    if (!ourSym) return;

    let st = this.symbolState.get(ourSym);
    if (!st) {
      st = {
        open: trade.p,
        high: trade.p,
        low: trade.p,
        volume: 0,
        vwapNumer: 0,
        seq: 0,
      };
      this.symbolState.set(ourSym, st);
    }

    st.high = Math.max(st.high, trade.p);
    st.low = Math.min(st.low, trade.p);
    st.volume += trade.v;
    st.vwapNumer += trade.p * trade.v;
    st.seq++;

    const vwapPrice = st.volume > 0 ? st.vwapNumer / st.volume : trade.p;
    const hs = halfSpreadFor(ourSym, trade.p);
    const changeAbs = trade.p - st.open;
    const changePct = st.open > 0 ? (changeAbs / st.open) * 100 : 0;

    const sym = ourSym as SymbolId;
    const quote: Quote = {
      symbol: sym,
      bid: price(Math.max(0, trade.p - hs)),
      ask: price(trade.p + hs),
      bidSize: quantity(Math.max(1, Math.round(trade.v))),
      askSize: quantity(Math.max(1, Math.round(trade.v))),
      last: price(trade.p),
      lastSize: quantity(Math.max(1, Math.round(trade.v))),
      open: price(st.open),
      high: price(st.high),
      low: price(st.low),
      close: price(st.open),
      volume: quantity(st.volume),
      vwap: price(vwapPrice),
      changeAbs,
      changePct,
      timestamp: epochMs(trade.t),
      seq: seqNum(st.seq),
    };

    this.emit({ type: "quote", data: quote });

    // Also forward raw trade tick so RecentTrades can display real Finnhub prices
    const tradeTick: Trade = {
      symbol:    sym,
      price:     price(trade.p),
      size:      quantity(Math.max(1, Math.round(trade.v))),
      side:      "unknown",           // Finnhub free tier doesn't provide direction
      timestamp: epochMs(trade.t),
      seq:       seqNum(st.seq),
      tradeId:   `fh-${ourSym}-${st.seq}`,
    };
    this.emit({ type: "trade", data: tradeTick });
  }

  private emit(msg: TickMessage): void {
    for (const listener of this.listeners) {
      try {
        listener(msg);
      } catch {
        // Isolate errors
      }
    }
  }
}
