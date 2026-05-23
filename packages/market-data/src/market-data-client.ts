/**
 * MarketDataClient — singleton data source manager.
 *
 * Source selection (in priority order):
 *  1. Finnhub real-time WS  — when NEXT_PUBLIC_FINNHUB_KEY is set
 *     - Supported symbols:  US stocks, US ETFs, crypto, forex
 *     - Unsupported symbols (FTSE, DAX, CAC, NIKKEI, HSI, GOLD, OIL): served by mock
 *  2. Full mock generator   — when no Finnhub key is present (default)
 *  3. Custom WS server      — when NEXT_PUBLIC_USE_MOCK=false and no Finnhub key
 */

import type {
  TickMessage,
  SubscriptionChannel,
  Subscription,
  ConnectionState,
  RestQuoteResponse,
  SymbolId,
} from "@trading/types";
import { getMockGenerator } from "./mock-generator";
import { FinnhubClient, FINNHUB_MOCK_SYMBOLS, isFinnhubSupported } from "./finnhub-client";

type ConnectionStateListener = (state: ConnectionState) => void;
type TickHandler = (msg: TickMessage) => void;

const WS_URL =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_WS_URL"] ?? "ws://localhost:8080/ws")
    : "ws://localhost:8080/ws";

const REST_URL =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_REST_URL"] ?? "http://localhost:8080/api")
    : "http://localhost:8080/api";

const FINNHUB_KEY =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_FINNHUB_KEY"] ?? "")
    : "";

const USE_MOCK =
  typeof process !== "undefined"
    ? (process.env["NEXT_PUBLIC_USE_MOCK"] ?? "true") === "true"
    : true;

const HEARTBEAT_INTERVAL_MS = 5_000;
const HEARTBEAT_TIMEOUT_MS = 10_000;
const RECONNECT_BASE_MS = 2_000;
const RECONNECT_MAX_MS = 30_000;
const REST_POLL_INTERVAL_MS = 500;

export class MarketDataClient {
  private static _instance: MarketDataClient | null = null;

  private ws: WebSocket | null = null;
  private connectionState: ConnectionState = "closed";
  private reconnectAttempt = 0;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private heartbeatTimeout: ReturnType<typeof setTimeout> | null = null;
  private restPollInterval: ReturnType<typeof setInterval> | null = null;
  private mockUnsubscribe: (() => void) | null = null;
  private finnhubClient: FinnhubClient | null = null;
  private finnhubUnsubscribe: (() => void) | null = null;

  private readonly subscriptions = new Map<string, Subscription>();
  private readonly tickHandlers = new Set<TickHandler>();
  private readonly stateListeners = new Set<ConnectionStateListener>();

  private constructor() {}

  static getInstance(): MarketDataClient {
    if (MarketDataClient._instance === null) {
      MarketDataClient._instance = new MarketDataClient();
    }
    return MarketDataClient._instance;
  }

  // ─── Connection ───────────────────────────────────────────────────────────

  connect(): void {
    if (
      this.connectionState === "live" ||
      this.connectionState === "connecting"
    ) {
      return;
    }
    this.setConnectionState("connecting");

    if (FINNHUB_KEY) {
      this.connectFinnhub();
    } else if (USE_MOCK) {
      this.connectMock();
    } else {
      this.connectWs();
    }
  }

  /** Pure mock — all symbols served by the generator */
  private connectMock(): void {
    const gen = getMockGenerator();
    gen.start();
    this.mockUnsubscribe = gen.addListener((tick) => this.dispatch(tick));
    this.setConnectionState("live");
  }

  /**
   * Finnhub mode:
   *  - FinnhubClient handles supported symbols (stocks, ETFs, crypto, forex)
   *  - MockGenerator handles the rest (FTSE, DAX, CAC, NIKKEI, HSI, GOLD, OIL)
   */
  private connectFinnhub(): void {
    // Mock runs for ALL symbols as baseline (Finnhub overrides when markets are open)
    const gen = getMockGenerator();
    gen.start();
    this.mockUnsubscribe = gen.addListener((tick) => {
      this.dispatch(tick);
    });

    // Finnhub for real-time supported symbols
    this.finnhubClient = new FinnhubClient(FINNHUB_KEY);
    this.finnhubUnsubscribe = this.finnhubClient.addListener((tick) => {
      this.dispatch(tick);
    });
    this.finnhubClient.start();

    this.setConnectionState("live");
  }

  private connectWs(): void {
    try {
      this.ws = new WebSocket(WS_URL);
    } catch {
      this.scheduleReconnect();
      return;
    }

    this.ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.setConnectionState("live");
      this.stopRestFallback();
      this.startHeartbeat();
      this.resubscribeAll();
    };

    this.ws.onmessage = (event: MessageEvent<string>) => {
      this.resetHeartbeatTimeout();
      try {
        const msg = JSON.parse(event.data) as TickMessage;
        this.dispatch(msg);
      } catch {
        // Ignore malformed frames
      }
    };

    this.ws.onerror = () => {
      this.setConnectionState("degraded");
    };

    this.ws.onclose = () => {
      this.stopHeartbeat();
      this.startRestFallback();
      this.scheduleReconnect();
    };
  }

  private scheduleReconnect(): void {
    const delay = Math.min(
      RECONNECT_BASE_MS * Math.pow(2, this.reconnectAttempt),
      RECONNECT_MAX_MS,
    );
    this.reconnectAttempt++;
    this.setConnectionState("degraded");
    this.reconnectTimeout = setTimeout(() => this.connectWs(), delay);
  }

  disconnect(): void {
    this.mockUnsubscribe?.();
    this.mockUnsubscribe = null;
    getMockGenerator().stop();

    this.finnhubUnsubscribe?.();
    this.finnhubUnsubscribe = null;
    this.finnhubClient?.stop();
    this.finnhubClient = null;

    this.stopHeartbeat();
    this.stopRestFallback();
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    this.ws?.close();
    this.ws = null;
    this.setConnectionState("closed");
    // Reset singleton so next connect() starts fresh
    MarketDataClient._instance = null;
  }

  // ─── Heartbeat ────────────────────────────────────────────────────────────

  private startHeartbeat(): void {
    this.heartbeatInterval = setInterval(() => {
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: "ping" }));
      }
    }, HEARTBEAT_INTERVAL_MS);
    this.resetHeartbeatTimeout();
  }

  private resetHeartbeatTimeout(): void {
    if (this.heartbeatTimeout) clearTimeout(this.heartbeatTimeout);
    this.heartbeatTimeout = setTimeout(() => this.ws?.close(), HEARTBEAT_TIMEOUT_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    if (this.heartbeatTimeout) {
      clearTimeout(this.heartbeatTimeout);
      this.heartbeatTimeout = null;
    }
  }

  // ─── REST Fallback ────────────────────────────────────────────────────────

  private startRestFallback(): void {
    if (this.restPollInterval !== null) return;
    this.restPollInterval = setInterval(() => {
      void this.pollRest();
    }, REST_POLL_INTERVAL_MS);
  }

  private stopRestFallback(): void {
    if (this.restPollInterval !== null) {
      clearInterval(this.restPollInterval);
      this.restPollInterval = null;
    }
  }

  private async pollRest(): Promise<void> {
    const symbols = [...this.subscriptions.keys()];
    if (symbols.length === 0) return;
    const qs = symbols.map((s) => `symbols=${encodeURIComponent(s)}`).join("&");
    try {
      const res = await fetch(`${REST_URL}/quotes?${qs}`);
      if (!res.ok) return;
      const data = (await res.json()) as RestQuoteResponse[];
      for (const item of data) {
        this.dispatch({ type: "quote", data: item.quote });
      }
    } catch {
      // Network unavailable
    }
  }

  // ─── Subscriptions ────────────────────────────────────────────────────────

  subscribe(
    sym: SymbolId,
    channels: ReadonlySet<SubscriptionChannel> = new Set(["quote"]),
  ): () => void {
    const key = sym as string;
    const existing = this.subscriptions.get(key);
    if (existing) {
      existing.refCount++;
    } else {
      this.subscriptions.set(key, { symbol: sym, channels, refCount: 1 });
      this.sendSubscribe(sym, channels);
    }
    return () => this.unsubscribe(sym);
  }

  private unsubscribe(sym: SymbolId): void {
    const key = sym as string;
    const sub = this.subscriptions.get(key);
    if (!sub) return;
    sub.refCount--;
    if (sub.refCount <= 0) {
      this.subscriptions.delete(key);
      this.sendUnsubscribe(sym, sub.channels);
    }
  }

  private sendSubscribe(sym: SymbolId, channels: ReadonlySet<SubscriptionChannel>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "subscribe", symbol: sym, channels: [...channels] }));
    }
  }

  private sendUnsubscribe(sym: SymbolId, channels: ReadonlySet<SubscriptionChannel>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: "unsubscribe", symbol: sym, channels: [...channels] }));
    }
  }

  private resubscribeAll(): void {
    for (const [, sub] of this.subscriptions) {
      this.sendSubscribe(sub.symbol, sub.channels);
    }
  }

  // ─── Event Bus ────────────────────────────────────────────────────────────

  addTickHandler(handler: TickHandler): () => void {
    this.tickHandlers.add(handler);
    return () => this.tickHandlers.delete(handler);
  }

  onConnectionStateChange(listener: ConnectionStateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.connectionState);
    return () => this.stateListeners.delete(listener);
  }

  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  isFinnhubMode(): boolean {
    return FINNHUB_KEY.length > 0;
  }

  private dispatch(msg: TickMessage): void {
    for (const handler of this.tickHandlers) {
      try {
        handler(msg);
      } catch {
        // Isolate errors
      }
    }
  }

  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState === state) return;
    this.connectionState = state;
    for (const listener of this.stateListeners) {
      try {
        listener(state);
      } catch {
        // Isolate errors
      }
    }
  }
}

export function getMarketDataClient(): MarketDataClient {
  return MarketDataClient.getInstance();
}
