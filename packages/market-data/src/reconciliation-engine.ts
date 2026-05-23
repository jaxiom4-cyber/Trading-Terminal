/**
 * ReconciliationEngine<T>
 *
 * Handles optimistic-apply → server ACK → snapshot re-request flow:
 *   1. applyOptimistic() — immediately applies a local update with a clientSeq tag
 *   2. acknowledge()     — reconciles a server ACK; if seqs diverge, flags mismatch
 *   3. applyServer()     — merges a server-authoritative value; detects stale updates
 *   4. sweep()           — removes pending optimistics older than TTL_MS (30 s)
 *
 * On mismatch the engine sets needsSnapshot=true for that symbol; callers are
 * expected to re-request a full snapshot and call applySnapshot() once received.
 */

import type {
  Reconcilable,
  OptimisticUpdate,
  ReconciliationAck,
  ReconciliationOutcome,
} from "@trading/types";
import { epochMs, seqNum, clientSeq as mkClientSeq } from "@trading/types";

const TTL_MS = 30_000;

export class ReconciliationEngine<T extends Reconcilable> {
  private readonly pending = new Map<string, OptimisticUpdate<T>[]>();
  private readonly confirmed = new Map<string, T>();
  private readonly mismatchedSymbols = new Set<string>();
  private clientSeqCounter = 0;

  applyOptimistic(symbol: string, value: T): { clientSeq: number; value: T } {
    const cs = mkClientSeq(++this.clientSeqCounter);
    const update: OptimisticUpdate<T> = {
      clientSeq: cs,
      symbol: symbol as import("@trading/types").SymbolId,
      optimisticValue: value,
      appliedAt: epochMs(Date.now()),
    };

    const list = this.pending.get(symbol) ?? [];
    list.push(update);
    this.pending.set(symbol, list);

    return { clientSeq: cs, value };
  }

  acknowledge(ack: ReconciliationAck): ReconciliationOutcome {
    const list = this.pending.get(ack.symbol);
    if (!list || list.length === 0) {
      return { kind: "stale", currentSeq: seqNum(0) };
    }

    const idx = list.findIndex((u) => u.clientSeq === ack.clientSeq);
    if (idx === -1) {
      return { kind: "stale", currentSeq: seqNum(0) };
    }

    const [update] = list.splice(idx, 1);
    if (!update) {
      return { kind: "stale", currentSeq: seqNum(0) };
    }

    if (!ack.ok || update.optimisticValue.seq !== ack.serverSeq) {
      this.mismatchedSymbols.add(ack.symbol);
      return {
        kind: "mismatch",
        expected: update.optimisticValue.seq,
        got: ack.serverSeq,
      };
    }

    this.confirmed.set(ack.symbol, update.optimisticValue);
    return { kind: "applied", seq: ack.serverSeq };
  }

  applyServer(symbol: string, value: T): ReconciliationOutcome {
    const current = this.confirmed.get(symbol);

    if (current !== undefined && value.seq <= current.seq) {
      return { kind: "stale", currentSeq: current.seq };
    }

    const pending = this.pending.get(symbol) ?? [];
    if (pending.length > 0) {
      // We have unacknowledged optimistics — check for divergence
      const lastOptimistic = pending[pending.length - 1];
      if (lastOptimistic && value.seq < lastOptimistic.optimisticValue.seq) {
        this.mismatchedSymbols.add(symbol);
        return {
          kind: "mismatch",
          expected: lastOptimistic.optimisticValue.seq,
          got: value.seq,
        };
      }
      // Server has caught up — clear pending for this symbol
      this.pending.delete(symbol);
    }

    this.confirmed.set(symbol, value);
    this.mismatchedSymbols.delete(symbol);
    return { kind: "applied", seq: value.seq };
  }

  applySnapshot(symbol: string, value: T): void {
    this.confirmed.set(symbol, value);
    this.pending.delete(symbol);
    this.mismatchedSymbols.delete(symbol);
  }

  getCurrent(symbol: string): T | undefined {
    return this.confirmed.get(symbol);
  }

  needsSnapshot(symbol: string): boolean {
    return this.mismatchedSymbols.has(symbol);
  }

  /** Sweep optimistic updates older than 30 s, flag those symbols for re-sync */
  sweep(): void {
    const cutoff = Date.now() - TTL_MS;
    for (const [symbol, list] of this.pending) {
      const stale = list.filter((u) => u.appliedAt < cutoff);
      if (stale.length > 0) {
        this.mismatchedSymbols.add(symbol);
        this.pending.set(
          symbol,
          list.filter((u) => u.appliedAt >= cutoff),
        );
      }
    }
  }

  /** Start a periodic sweep; returns a dispose function */
  startSweep(): () => void {
    const id = setInterval(() => this.sweep(), TTL_MS / 2);
    return () => clearInterval(id);
  }
}
