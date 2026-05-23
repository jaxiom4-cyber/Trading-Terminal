# Trading Terminal

Production-grade institutional trading terminal built as a Turborepo monorepo.

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript 5 (strict mode) |
| Styling | Tailwind CSS v3 |
| State | Zustand 4 with `subscribeWithSelector` |
| Real-time | WebSocket + REST fallback |
| Monorepo | Turborepo |

## Monorepo structure

```
trading-terminal/
├── apps/
│   └── terminal/              # Next.js 14 application
│       ├── src/app/           # App Router pages & layout
│       └── src/components/    # Terminal UI components
├── packages/
│   ├── types/                 # Shared branded TypeScript types
│   ├── market-data/           # WS client, ring buffer, hot cache, store, hooks
│   ├── ui/                    # Shared component library (PriceCell, Badge, Panel)
│   └── config/                # Shared ESLint, Tailwind, TS configs
├── turbo.json
└── package.json
```

## Prerequisites

- Node.js >= 20
- npm >= 10

## Running the dev environment

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment (optional)

```bash
cp apps/terminal/.env.local.example apps/terminal/.env.local
```

By default `NEXT_PUBLIC_USE_MOCK=true` — the terminal runs entirely with the
built-in mock data generator (no server required).

To connect to a real WebSocket server set:
```
NEXT_PUBLIC_USE_MOCK=false
NEXT_PUBLIC_WS_URL=ws://your-server:8080/ws
NEXT_PUBLIC_REST_URL=http://your-server:8080/api
```

### 3. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Other scripts

```bash
npm run build        # Production build (all packages)
npm run type-check   # TypeScript check across monorepo
npm run lint         # ESLint across monorepo
npm run clean        # Remove all build artefacts + node_modules
```

## Architecture overview

### Data flow

```
MockDataGenerator / WebSocket
        │  TickMessage stream
        ▼
MarketDataClient  (singleton, ref-counted subs, auto-reconnect)
        │
        ├──▶ HotCache          (SharedArrayBuffer Float64, Atomics, 2048 slots)
        │
        └──▶ ThrottleEngine    (16 ms coalesce, single setInterval)
                  │
                  ▼
           Zustand store       (subscribeWithSelector)
                  │
                  ▼
           useMarketData()     (per-symbol hook, self-cleaning)
                  │
                  ▼
           WatchlistRow        (memo'd, PriceCell flash on tick direction)
```

### Key packages

#### `@trading/types`
Branded primitive types (`SymbolId`, `Price`, `Quantity`, `SeqNum`, …),
market data interfaces (`Quote`, `Trade`, `OrderBook`, `TickMessage`),
and reconciliation types.

#### `@trading/market-data`
- **RingBuffer\<T\>** — 1024-slot fixed ring buffer, O(1) push
- **HotCache** — `SharedArrayBuffer`-backed binary store; one 112-byte Float64 slot per symbol; `Atomics.store/load` for cross-thread safety
- **ThrottleEngine\<T\>** — single `setInterval` driving N per-consumer callbacks at ≤60fps
- **MarketDataClient** — WS primary, REST fallback at 500ms, 5s heartbeat, 2s backoff reconnect, ref-counted subscriptions
- **ReconciliationEngine\<T\>** — optimistic apply, `clientSeq` tagging, ACK reconciliation, 30s TTL sweep
- **MockDataGenerator** — GBM price model, 20 symbols, 100ms tick rate
- **ColdCacheSharedWorker** — IndexedDB flush every 5s, shared across tabs

#### `@trading/ui`
- **PriceCell** — number cell with green/red 300ms flash on uptick/downtick
- **Badge** — status variants: live / warning / error / neutral
- **Panel** — dark surface container with optional scrollable body

#### `@trading/config`
Shared Tailwind preset and ESLint config consumed by all packages.

### SharedArrayBuffer requirements

The `HotCache` uses `SharedArrayBuffer` which requires cross-origin isolation.
The Next.js app sets the required `COOP` / `COEP` headers in `next.config.js`:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

If your deployment proxy strips these headers, add them at the reverse-proxy level.

## Connecting a real market data server

The `MarketDataClient` expects the server to speak a simple JSON envelope:

**Subscribe:**
```json
{ "type": "subscribe", "symbol": "AAPL", "channels": ["quote"] }
```

**Inbound quote tick:**
```json
{
  "type": "quote",
  "data": {
    "symbol": "AAPL",
    "bid": 182.45,
    "ask": 182.47,
    ...
  }
}
```

**Heartbeat (server → client):**
```json
{ "type": "heartbeat", "ts": 1716220800000 }
```

Full type definitions are in `packages/types/src/market.ts`.


