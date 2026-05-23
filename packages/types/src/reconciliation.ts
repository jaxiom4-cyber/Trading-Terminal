import type { SeqNum, ClientSeq, EpochMs, SymbolId } from "./primitives";

/** Wrapper added to any entity managed by ReconciliationEngine */
export interface Reconcilable {
  readonly seq: SeqNum;
}

/** Optimistic update tagged with a client-side sequence number */
export interface OptimisticUpdate<T extends Reconcilable> {
  readonly clientSeq: ClientSeq;
  readonly symbol: SymbolId;
  readonly optimisticValue: T;
  readonly appliedAt: EpochMs;
}

/** Server ACK for a previously submitted optimistic update */
export interface ReconciliationAck {
  readonly clientSeq: ClientSeq;
  readonly serverSeq: SeqNum;
  readonly symbol: SymbolId;
  readonly ok: boolean;
}

/** Outcome of applying a server update through the reconciliation engine */
export type ReconciliationOutcome =
  | { readonly kind: "applied"; readonly seq: SeqNum }
  | { readonly kind: "mismatch"; readonly expected: SeqNum; readonly got: SeqNum }
  | { readonly kind: "stale"; readonly currentSeq: SeqNum };
