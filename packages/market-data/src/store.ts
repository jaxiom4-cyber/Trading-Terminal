/**
 * Zustand market-data store slice.
 *
 * Uses subscribeWithSelector to allow fine-grained reactivity — consumers
 * can subscribe to a single symbol's quote without re-rendering on unrelated updates.
 */

import { createStore } from "zustand/vanilla";
import { subscribeWithSelector } from "zustand/middleware";
import type { Quote, ConnectionState, SymbolId } from "@trading/types";

export interface MarketDataState {
  /** Keyed by SymbolId string */
  quotes: Readonly<Record<string, Quote>>;
  connectionState: ConnectionState;
  lastHeartbeat: number | null;

  // Mutators
  setQuote: (quote: Quote) => void;
  setConnectionState: (state: ConnectionState) => void;
  setLastHeartbeat: (ts: number) => void;
  resetQuotes: () => void;
}

export const marketDataStore = createStore<MarketDataState>()(
  subscribeWithSelector((set) => ({
    quotes: {},
    connectionState: "closed",
    lastHeartbeat: null,

    setQuote(quote: Quote) {
      set((state) => ({
        quotes: {
          ...state.quotes,
          [quote.symbol]: quote,
        },
      }));
    },

    setConnectionState(connectionState: ConnectionState) {
      set({ connectionState });
    },

    setLastHeartbeat(ts: number) {
      set({ lastHeartbeat: ts });
    },

    resetQuotes() {
      set({ quotes: {} });
    },
  })),
);

/**
 * Custom equality check for Quote — avoids re-renders when the reference
 * changes but meaningful fields haven't.
 */
export function quotesEqual(a: Quote | undefined, b: Quote | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.bid === b.bid &&
    a.ask === b.ask &&
    a.last === b.last &&
    a.volume === b.volume &&
    a.changePct === b.changePct &&
    a.seq === b.seq
  );
}

/** Select a single symbol's quote from the store state */
export function selectQuote(
  symbol: SymbolId,
): (state: MarketDataState) => Quote | undefined {
  return (state) => state.quotes[symbol as string];
}
