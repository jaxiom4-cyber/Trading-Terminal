/**
 * ThrottleEngine — coalesces high-frequency updates to 16 ms (≈60fps) intervals.
 *
 * A single setInterval drives all consumers, avoiding N timers for N subscribers.
 * Each consumer receives at most one callback per interval, carrying the latest
 * pending value for each symbol it cares about.
 */

export type ThrottleCallback<T> = (updates: Map<string, T>) => void;

interface ConsumerEntry<T> {
  readonly callback: ThrottleCallback<T>;
  /** Symbols this consumer subscribed to, or null meaning "all" */
  readonly symbols: ReadonlySet<string> | null;
  pending: Map<string, T>;
}

const COALESCE_INTERVAL_MS = 16;

export class ThrottleEngine<T> {
  private readonly consumers = new Map<symbol, ConsumerEntry<T>>();
  private intervalId: ReturnType<typeof setInterval> | null = null;

  /**
   * Register a consumer callback.
   * @param callback - invoked every ~16ms with a Map of symbol→latestValue
   * @param symbols  - restrict to these symbols; omit / pass null for all
   * @returns dispose function — call it to unsubscribe
   */
  subscribe(
    callback: ThrottleCallback<T>,
    symbols: ReadonlySet<string> | null = null,
  ): () => void {
    const key = Symbol();
    this.consumers.set(key, { callback, symbols, pending: new Map() });
    this.ensureRunning();

    return () => {
      this.consumers.delete(key);
      if (this.consumers.size === 0) this.stop();
    };
  }

  /** Enqueue an update — consumers will receive it on the next tick */
  push(symbol: string, value: T): void {
    for (const entry of this.consumers.values()) {
      if (entry.symbols === null || entry.symbols.has(symbol)) {
        entry.pending.set(symbol, value);
      }
    }
  }

  private ensureRunning(): void {
    if (this.intervalId !== null) return;
    this.intervalId = setInterval(() => this.flush(), COALESCE_INTERVAL_MS);
  }

  private flush(): void {
    for (const entry of this.consumers.values()) {
      if (entry.pending.size === 0) continue;
      const snapshot = new Map(entry.pending);
      entry.pending.clear();
      try {
        entry.callback(snapshot);
      } catch {
        // Isolate consumer errors so they don't kill the shared driver
      }
    }
  }

  private stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  dispose(): void {
    this.stop();
    this.consumers.clear();
  }
}
