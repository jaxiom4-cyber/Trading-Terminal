"use client";

import React, { useMemo } from "react";
import { Panel, PanelTitle } from "@trading/ui";
import { useTerminalStore } from "@/store/terminalStore";
import { useMarketData } from "@trading/market-data";
import { TermLabel } from "./TermTooltip";

// Generate deterministic mock book levels from a mid price
function buildLevels(mid: number, decimals: number, count = 8) {
  const tickSize =
    mid < 10 ? 0.0001
    : mid < 100 ? 0.01
    : mid < 1000 ? 0.1
    : mid < 10_000 ? 1
    : 10;

  const bids: { price: number; size: number }[] = [];
  const asks: { price: number; size: number }[] = [];

  for (let i = 0; i < count; i++) {
    const bidPrice = mid - tickSize * (i + 1);
    const askPrice = mid + tickSize * (i + 1);
    const sizeBase = 500 + (count - i) * 200;
    const bidSize = Math.round(sizeBase * (0.7 + ((Math.sin(bidPrice * 31) + 1) / 2) * 0.6));
    const askSize = Math.round(sizeBase * (0.7 + ((Math.sin(askPrice * 37) + 1) / 2) * 0.6));
    bids.push({ price: bidPrice, size: bidSize });
    asks.push({ price: askPrice, size: askSize });
  }

  return { bids, asks };
}

function fmtPrice(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtSize(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

// ─── Component ────────────────────────────────────────────────────────────────

export function OrderBookPanel(): React.ReactElement {
  const { activeSymbol } = useTerminalStore();
  const quote = useMarketData(activeSymbol);

  const decimals =
    activeSymbol === "BTC-USD" ? 0
    : activeSymbol === "GBP-USD" || activeSymbol === "EUR-USD" ? 4
    : ["NIKKEI", "DAX", "FTSE", "CAC", "HSI"].includes(activeSymbol as string) ? 0
    : 2;

  const mid = quote?.last ?? 0;
  const { bids, asks } = useMemo(
    () => (mid > 0 ? buildLevels(mid, decimals) : { bids: [], asks: [] }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Math.round(mid * 10000), decimals],
  );

  const maxBidSize = Math.max(...bids.map((b) => b.size), 1);
  const maxAskSize = Math.max(...asks.map((a) => a.size), 1);
  const spread = quote ? quote.ask - quote.bid : 0;

  return (
    <Panel
      className="h-full rounded-none border-0 border-l border-[var(--color-border)]"
      scrollable={false}
      header={
        <div className="flex items-center justify-between w-full">
          <PanelTitle>Order Book</PanelTitle>
          <span className="text-2xs font-mono text-[var(--color-accent)] tracking-widest">
            {activeSymbol}
          </span>
        </div>
      }
    >
      {/* Column headers */}
      <div className="grid grid-cols-3 px-3 py-2 text-2xs uppercase tracking-wider text-[var(--color-text-muted)] border-b border-[var(--color-border)]">
        <span><TermLabel termKey="SIZE">Size</TermLabel></span>
        <span className="text-center">Price</span>
        <span className="text-right"><TermLabel termKey="DEPTH">Depth</TermLabel></span>
      </div>

      {/* Asks — reversed so best ask is closest to spread */}
      <div className="flex flex-col-reverse">
        {asks.map((ask, i) => (
          <div
            key={i}
            className="relative grid grid-cols-3 px-3 py-1 text-2xs font-mono hover:bg-[var(--color-surface-2)]"
          >
            <div
              className="absolute inset-y-0 right-0"
              style={{ width: `${(ask.size / maxAskSize) * 55}%`, background: "var(--color-ob-ask-depth)" }}
            />
            <span className="text-[var(--color-text-muted)] relative z-10">{fmtSize(ask.size)}</span>
            <span className="text-center text-[var(--color-negative)] relative z-10">
              {fmtPrice(ask.price, decimals)}
            </span>
            <span className="text-right text-[var(--color-text-muted)] relative z-10">
              {fmtSize(ask.size)}
            </span>
          </div>
        ))}
      </div>

      {/* Spread row */}
      <div className="px-3 py-2 border-y border-[var(--color-border)] flex items-center justify-between bg-[var(--color-surface-2)]">
        <span className="text-2xs font-mono text-[var(--color-text-muted)] uppercase tracking-widest">
          <TermLabel termKey="SPREAD">Spread</TermLabel>
        </span>
        <span className="text-2xs font-mono text-[var(--color-text-secondary)]">
          {quote ? fmtPrice(spread, decimals) : "—"}
        </span>
      </div>

      {/* Bids */}
      <div className="flex flex-col">
        {bids.map((bid, i) => (
          <div
            key={i}
            className="relative grid grid-cols-3 px-3 py-1 text-2xs font-mono hover:bg-[var(--color-surface-2)]"
          >
            <div
              className="absolute inset-y-0 right-0"
              style={{ width: `${(bid.size / maxBidSize) * 55}%`, background: "var(--color-ob-bid-depth)" }}
            />
            <span className="text-[var(--color-text-muted)] relative z-10">{fmtSize(bid.size)}</span>
            <span className="text-center text-[var(--color-positive)] relative z-10">
              {fmtPrice(bid.price, decimals)}
            </span>
            <span className="text-right text-[var(--color-text-muted)] relative z-10">
              {fmtSize(bid.size)}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
