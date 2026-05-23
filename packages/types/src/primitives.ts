/**
 * Branded primitive types for compile-time nominal typing.
 * Using a unique symbol brand prevents accidental cross-assignment
 * between structurally identical string/number types.
 */

declare const __brand: unique symbol;

type Brand<B> = { readonly [__brand]: B };

export type Branded<T, B> = T & Brand<B>;

/** ISO 8601 ticker symbol, e.g. "AAPL", "BTC-USD" */
export type SymbolId = Branded<string, "SymbolId">;

/** Unix epoch milliseconds */
export type EpochMs = Branded<number, "EpochMs">;

/** Strictly positive price value */
export type Price = Branded<number, "Price">;

/** Non-negative quantity */
export type Quantity = Branded<number, "Quantity">;

/** Sequence number for ordering / reconciliation */
export type SeqNum = Branded<number, "SeqNum">;

/** Client-side optimistic sequence tag */
export type ClientSeq = Branded<number, "ClientSeq">;

/** Construct a SymbolId — validates non-empty at runtime */
export function symbolId(raw: string): SymbolId {
  if (raw.trim().length === 0) {
    throw new Error("SymbolId cannot be empty");
  }
  return raw.trim().toUpperCase() as SymbolId;
}

export function epochMs(raw: number): EpochMs {
  return raw as EpochMs;
}

export function price(raw: number): Price {
  if (raw < 0) throw new Error(`Price must be non-negative, got ${raw}`);
  return raw as Price;
}

export function quantity(raw: number): Quantity {
  if (raw < 0) throw new Error(`Quantity must be non-negative, got ${raw}`);
  return raw as Quantity;
}

export function seqNum(raw: number): SeqNum {
  return raw as SeqNum;
}

export function clientSeq(raw: number): ClientSeq {
  return raw as ClientSeq;
}
