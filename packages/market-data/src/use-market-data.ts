/**
 * useMarketData — React hook wiring a component to a single symbol's live quote.
 *
 * Behaviour:
 *  - On mount: registers with MarketDataClient (ref-counted subscribe)
 *  - On symbol change: unsubscribes old, subscribes new
 *  - On unmount: unsubscribes and cleans up
 *  - Returns the latest Quote from the Zustand store, or null if not yet received
 */

"use client";

import { useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import type { Quote, SymbolId } from "@trading/types";
import { getMarketDataClient } from "./market-data-client";
import { marketDataStore, quotesEqual, selectQuote } from "./store";

export function useMarketData(symbol: SymbolId): Quote | null {
  const client = getMarketDataClient();

  // Track previous symbol for cleanup
  const prevSymbolRef = useRef<SymbolId | null>(null);
  const disposeSubRef = useRef<(() => void) | null>(null);

  const [, forceRender] = useState(0);

  // Subscribe/unsubscribe on symbol change
  useEffect(() => {
    const prev = prevSymbolRef.current;

    // Clean up previous subscription
    if (prev !== null && prev !== symbol) {
      disposeSubRef.current?.();
      disposeSubRef.current = null;
    }

    if (prevSymbolRef.current !== symbol) {
      prevSymbolRef.current = symbol;
      disposeSubRef.current = client.subscribe(symbol);

      // Ensure client is connected
      client.connect();
    }

    return () => {
      disposeSubRef.current?.();
      disposeSubRef.current = null;
      prevSymbolRef.current = null;
    };
  }, [symbol, client]);

  // Fine-grained Zustand subscription via subscribeWithSelector
  const quote = useStore(
    marketDataStore,
    selectQuote(symbol),
    // useStore accepts an equality function as 3rd arg when using subscribeWithSelector
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    quotesEqual as any,
  );

  return quote ?? null;
}

/**
 * useConnectionState — subscribe to WS connection state from the store
 */
export function useConnectionState(): import("@trading/types").ConnectionState {
  return useStore(marketDataStore, (s) => s.connectionState);
}
