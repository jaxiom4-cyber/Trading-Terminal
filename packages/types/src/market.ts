import type { SymbolId, EpochMs, Price, Quantity, SeqNum } from "./primitives";

/** Level-1 best bid/ask quote */
export interface Quote {
  readonly symbol: SymbolId;
  readonly bid: Price;
  readonly ask: Price;
  readonly bidSize: Quantity;
  readonly askSize: Quantity;
  readonly last: Price;
  readonly lastSize: Quantity;
  readonly open: Price;
  readonly high: Price;
  readonly low: Price;
  readonly close: Price;
  readonly volume: Quantity;
  readonly vwap: Price;
  readonly changeAbs: number;
  readonly changePct: number;
  readonly timestamp: EpochMs;
  readonly seq: SeqNum;
}

/** Single executed trade print */
export interface Trade {
  readonly symbol: SymbolId;
  readonly price: Price;
  readonly size: Quantity;
  readonly side: "buy" | "sell" | "unknown";
  readonly timestamp: EpochMs;
  readonly seq: SeqNum;
  readonly tradeId: string;
}

/** Level-2 order book entry */
export interface BookLevel {
  readonly price: Price;
  readonly size: Quantity;
  readonly count: number;
}

/** Level-2 order book snapshot/update */
export interface OrderBook {
  readonly symbol: SymbolId;
  readonly bids: readonly BookLevel[];
  readonly asks: readonly BookLevel[];
  readonly timestamp: EpochMs;
  readonly seq: SeqNum;
}

/** Inbound WebSocket tick — discriminated union */
export type TickMessage =
  | { readonly type: "quote"; readonly data: Quote }
  | { readonly type: "trade"; readonly data: Trade }
  | { readonly type: "book"; readonly data: OrderBook }
  | { readonly type: "heartbeat"; readonly ts: EpochMs }
  | { readonly type: "error"; readonly code: string; readonly message: string };

/** Full symbol snapshot delivered on subscribe or reconnect */
export interface SnapshotPayload {
  readonly symbol: SymbolId;
  readonly quote: Quote;
  readonly book: OrderBook;
  readonly recentTrades: readonly Trade[];
  readonly snapshotSeq: SeqNum;
}

/** Subscription channel discriminant */
export type SubscriptionChannel = "quote" | "trade" | "book";

/** Ref-counted subscription record kept by MarketDataClient */
export interface Subscription {
  readonly symbol: SymbolId;
  readonly channels: ReadonlySet<SubscriptionChannel>;
  refCount: number;
}

/** Connection states exposed to UI */
export type ConnectionState =
  | "connecting"
  | "live"
  | "degraded"
  | "closed"
  | "error";

/** REST fallback response envelope */
export interface RestQuoteResponse {
  readonly symbol: SymbolId;
  readonly quote: Quote;
  readonly serverTs: EpochMs;
}
