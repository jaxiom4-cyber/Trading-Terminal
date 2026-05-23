/**
 * ColdCacheSharedWorker — IndexedDB-backed cold cache running as a SharedWorker.
 *
 * Architecture:
 *  - Multiple browser tabs share one worker instance (SharedWorker semantics)
 *  - Received quotes are buffered in-memory; flushed to IndexedDB every 5 s
 *  - On connect a tab may request the latest snapshot from IDB
 *
 * Message protocol (tab → worker):
 *   { type: "quote",    data: Quote }           — store/update quote
 *   { type: "get",      symbol: string }         — request latest cached quote
 *   { type: "get-all" }                          — request all cached quotes
 *
 * Message protocol (worker → tab):
 *   { type: "snapshot", symbol: string, data: Quote }
 *   { type: "snapshot-all", data: Record<string, Quote> }
 */

/// <reference lib="webworker" />

import type { Quote } from "@trading/types";

declare const self: SharedWorkerGlobalScope;

const DB_NAME = "trading-cold-cache";
const DB_VERSION = 1;
const STORE_NAME = "quotes";
const FLUSH_INTERVAL_MS = 5_000;

let db: IDBDatabase | null = null;
const ports = new Set<MessagePort>();
const pendingFlush = new Map<string, Quote>();

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const database = req.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "symbol" });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function flush(): Promise<void> {
  if (!db || pendingFlush.size === 0) return;
  const tx = db.transaction(STORE_NAME, "readwrite");
  const store = tx.objectStore(STORE_NAME);

  for (const [, quote] of pendingFlush) {
    store.put(quote);
  }
  pendingFlush.clear();

  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getQuote(symbol: string): Promise<Quote | undefined> {
  if (!db) return undefined;
  const tx = db.transaction(STORE_NAME, "readonly");
  const store = tx.objectStore(STORE_NAME);
  return new Promise<Quote | undefined>((resolve, reject) => {
    const req = store.get(symbol);
    req.onsuccess = () => resolve(req.result as Quote | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function getAllQuotes(): Promise<Record<string, Quote>> {
  if (!db) return {};
  const tx = db.transaction(STORE_NAME, "readonly");
  const store = tx.objectStore(STORE_NAME);
  return new Promise<Record<string, Quote>>((resolve, reject) => {
    const req = store.getAll();
    req.onsuccess = () => {
      const result: Record<string, Quote> = {};
      for (const q of req.result as Quote[]) {
        result[q.symbol] = q;
      }
      resolve(result);
    };
    req.onerror = () => reject(req.error);
  });
}

function broadcast(msg: unknown): void {
  for (const port of ports) {
    port.postMessage(msg);
  }
}

// ─── SharedWorker entry point ─────────────────────────────────────────────

void (async () => {
  db = await openDb();

  setInterval(() => {
    void flush();
  }, FLUSH_INTERVAL_MS);

  self.onconnect = (event: MessageEvent) => {
    const port = event.ports[0];
    if (!port) return;

    ports.add(port);

    port.onmessage = (e: MessageEvent) => {
      const msg = e.data as { type: string; data?: Quote; symbol?: string };

      switch (msg.type) {
        case "quote": {
          if (!msg.data) return;
          pendingFlush.set(msg.data.symbol, msg.data);
          break;
        }
        case "get": {
          if (!msg.symbol) return;
          void (async () => {
            const q = await getQuote(msg.symbol!);
            if (q) {
              port.postMessage({ type: "snapshot", symbol: msg.symbol, data: q });
            }
          })();
          break;
        }
        case "get-all": {
          void (async () => {
            const all = await getAllQuotes();
            port.postMessage({ type: "snapshot-all", data: all });
          })();
          break;
        }
      }
    };

    port.onmessageerror = () => {
      ports.delete(port);
    };

    port.start();
  };
})();
