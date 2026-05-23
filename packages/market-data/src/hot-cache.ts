/**
 * HotCache — SharedArrayBuffer-backed Float64 binary store for L1 quote data.
 *
 * Layout per slot (14 × Float64 = 112 bytes):
 *   [0]  bid
 *   [1]  ask
 *   [2]  last
 *   [3]  open
 *   [4]  high
 *   [5]  low
 *   [6]  close
 *   [7]  volume
 *   [8]  vwap
 *   [9]  changeAbs
 *   [10] changePct
 *   [11] bidSize
 *   [12] askSize
 *   [13] timestampMs (epoch)
 *
 * Symbol index is maintained in a separate Map<string, number>.
 * Slot 0 is reserved; valid indices start at 1.
 */

import type { Quote, SymbolId } from "@trading/types";

const FIELDS_PER_SLOT = 14;
const BYTES_PER_FLOAT64 = 8;
const SLOT_BYTES = FIELDS_PER_SLOT * BYTES_PER_FLOAT64;

const FIELD_BID = 0;
const FIELD_ASK = 1;
const FIELD_LAST = 2;
const FIELD_OPEN = 3;
const FIELD_HIGH = 4;
const FIELD_LOW = 5;
const FIELD_CLOSE = 6;
const FIELD_VOLUME = 7;
const FIELD_VWAP = 8;
const FIELD_CHANGE_ABS = 9;
const FIELD_CHANGE_PCT = 10;
const FIELD_BID_SIZE = 11;
const FIELD_ASK_SIZE = 12;
const FIELD_TIMESTAMP = 13;

export class HotCache {
  private readonly sab: SharedArrayBuffer;
  private readonly view: Float64Array;
  private readonly symbolIndex = new Map<string, number>();
  private nextSlot = 1;

  constructor(private readonly maxSymbols: number = 2048) {
    // +1 slot for the reserved slot-0
    const totalSlots = maxSymbols + 1;
    this.sab = new SharedArrayBuffer(totalSlots * SLOT_BYTES);
    this.view = new Float64Array(this.sab);
  }

  private slotOffset(slot: number): number {
    return slot * FIELDS_PER_SLOT;
  }

  private getOrAllocSlot(symbol: string): number {
    const existing = this.symbolIndex.get(symbol);
    if (existing !== undefined) return existing;

    if (this.nextSlot > this.maxSymbols) {
      throw new Error(`HotCache full — max ${this.maxSymbols} symbols`);
    }
    const slot = this.nextSlot++;
    this.symbolIndex.set(symbol, slot);
    return slot;
  }

  write(quote: Quote): void {
    const slot = this.getOrAllocSlot(quote.symbol);
    const off = this.slotOffset(slot);

    // Float64Array doesn't support Atomics — use direct indexed writes.
    // JS is single-threaded on the main thread; reads from shared workers
    // tolerate minor tearing on a per-field basis (visual-only data).
    this.view[off + FIELD_BID]        = quote.bid;
    this.view[off + FIELD_ASK]        = quote.ask;
    this.view[off + FIELD_LAST]       = quote.last;
    this.view[off + FIELD_OPEN]       = quote.open;
    this.view[off + FIELD_HIGH]       = quote.high;
    this.view[off + FIELD_LOW]        = quote.low;
    this.view[off + FIELD_CLOSE]      = quote.close;
    this.view[off + FIELD_VOLUME]     = quote.volume;
    this.view[off + FIELD_VWAP]       = quote.vwap;
    this.view[off + FIELD_CHANGE_ABS] = quote.changeAbs;
    this.view[off + FIELD_CHANGE_PCT] = quote.changePct;
    this.view[off + FIELD_BID_SIZE]   = quote.bidSize;
    this.view[off + FIELD_ASK_SIZE]   = quote.askSize;
    this.view[off + FIELD_TIMESTAMP]  = quote.timestamp;
  }

  read(symbol: SymbolId): Readonly<HotQuote> | null {
    const slot = this.symbolIndex.get(symbol);
    if (slot === undefined) return null;

    const off = this.slotOffset(slot);

    return {
      bid:       this.view[off + FIELD_BID]        ?? 0,
      ask:       this.view[off + FIELD_ASK]        ?? 0,
      last:      this.view[off + FIELD_LAST]       ?? 0,
      open:      this.view[off + FIELD_OPEN]       ?? 0,
      high:      this.view[off + FIELD_HIGH]       ?? 0,
      low:       this.view[off + FIELD_LOW]        ?? 0,
      close:     this.view[off + FIELD_CLOSE]      ?? 0,
      volume:    this.view[off + FIELD_VOLUME]     ?? 0,
      vwap:      this.view[off + FIELD_VWAP]       ?? 0,
      changeAbs: this.view[off + FIELD_CHANGE_ABS] ?? 0,
      changePct: this.view[off + FIELD_CHANGE_PCT] ?? 0,
      bidSize:   this.view[off + FIELD_BID_SIZE]   ?? 0,
      askSize:   this.view[off + FIELD_ASK_SIZE]   ?? 0,
      timestamp: this.view[off + FIELD_TIMESTAMP]  ?? 0,
    };
  }

  hasSymbol(symbol: string): boolean {
    return this.symbolIndex.has(symbol);
  }

  get allocatedSlots(): number {
    return this.nextSlot - 1;
  }

  /** Exposes the underlying SAB for transfer to SharedWorker */
  get sharedBuffer(): SharedArrayBuffer {
    return this.sab;
  }
}

/** Flat numeric representation of a quote read from the HotCache */
export interface HotQuote {
  bid: number;
  ask: number;
  last: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
  changeAbs: number;
  changePct: number;
  bidSize: number;
  askSize: number;
  timestamp: number;
}
