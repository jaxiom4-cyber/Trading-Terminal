/**
 * MarketDataBridge — wires MockGenerator/MarketDataClient → Zustand store.
 * HotCache is created lazily and gracefully skipped if SharedArrayBuffer
 * is unavailable (e.g. missing COOP/COEP headers in some browsers).
 */

import type { TickMessage } from "@trading/types";
import { getMarketDataClient } from "./market-data-client";
import { ThrottleEngine } from "./throttle-engine";
import { marketDataStore } from "./store";

let _initialized = false;
let _disposeHandlers: Array<() => void> = [];
let _throttleEngine: ThrottleEngine<import("@trading/types").Quote> | null = null;

export function initMarketDataBridge(): () => void {
  if (_initialized) {
    return disposeBridge;
  }
  _initialized = true;

  // Create a fresh ThrottleEngine each time
  _throttleEngine = new ThrottleEngine<import("@trading/types").Quote>();

  const client = getMarketDataClient();

  // Wire connection state → store
  const disposeState = client.onConnectionStateChange((state) => {
    marketDataStore.getState().setConnectionState(state);
  });

  // Wire tick messages → ThrottleEngine (skip HotCache if SAB unavailable)
  const disposeTickHandler = client.addTickHandler((msg: TickMessage) => {
    if (msg.type === "quote") {
      _throttleEngine?.push(msg.data.symbol, msg.data);
    } else if (msg.type === "heartbeat") {
      marketDataStore.getState().setLastHeartbeat(msg.ts);
    }
  });

  // Wire ThrottleEngine → Zustand store (≤60fps)
  const disposeThrottle = _throttleEngine.subscribe((updates) => {
    const { setQuote } = marketDataStore.getState();
    for (const [, quote] of updates) {
      setQuote(quote);
    }
  });

  client.connect();

  _disposeHandlers = [disposeState, disposeTickHandler, disposeThrottle];
  return disposeBridge;
}

function disposeBridge(): void {
  for (const dispose of _disposeHandlers) {
    dispose();
  }
  _disposeHandlers = [];
  _initialized = false;
  _throttleEngine?.dispose();
  _throttleEngine = null;
  getMarketDataClient().disconnect();
}
