"use client";

import React, { useState } from "react";
import { useTerminalStore } from "@/store/terminalStore";
import { useMarketData } from "@trading/market-data";
import { WatchlistWidget } from "./WatchlistWidget";
import { ChartPanel } from "./ChartPanel";
import { OrderBookPanel } from "./OrderBookPanel";

// ── Collapsed order-book strip ────────────────────────────────────────────────

function CollapsedStrip({
  onExpand,
}: {
  onExpand: () => void;
}): React.ReactElement {
  const { activeSymbol } = useTerminalStore();
  const quote = useMarketData(activeSymbol);

  // Determine decimal precision
  const sym = activeSymbol as string;
  const decimals =
    sym === "BTC-USD" ? 0
    : sym.includes("-USD") || sym.includes("-") ? 4
    : 2;

  const fmt = (n: number) =>
    n.toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });

  const spread = quote ? quote.ask - quote.bid : null;

  return (
    <div className="flex flex-col items-center h-full py-2 gap-2 select-none">

      {/* Expand arrow */}
      <button
        onClick={onExpand}
        className="w-7 h-7 flex items-center justify-center rounded hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors flex-shrink-0"
        title="Expand Order Book"
      >
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M5 2L1 6l4 4M1 6h10" />
        </svg>
      </button>

      {/* Vertical label */}
      <div
        className="flex-1 flex items-center justify-center"
        style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
      >
        <span className="text-2xs font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
          Order Book
        </span>
      </div>

      {/* Bid / Ask / Spread — rotated */}
      {quote && (
        <div
          className="flex items-center gap-2 pb-1"
          style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
        >
          <span className="text-2xs font-mono text-[var(--color-positive)]">{fmt(quote.bid)}</span>
          <span className="text-2xs text-[var(--color-border)]">·</span>
          <span className="text-2xs font-mono text-[var(--color-negative)]">{fmt(quote.ask)}</span>
          {spread != null && (
            <>
              <span className="text-2xs text-[var(--color-border)]">·</span>
              <span className="text-2xs font-mono text-[var(--color-text-muted)]">
                {fmt(spread)}
              </span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main layout ───────────────────────────────────────────────────────────────

export function WorkspaceLayout(): React.ReactElement {
  const { activeView } = useTerminalStore();
  const isNews = activeView === "news";

  const [obCollapsed, setObCollapsed] = useState(false);

  return (
    <div className="flex h-full overflow-hidden gap-px bg-[var(--color-border)]">

      {/* Left sidebar — shrinks to tab strip when news is active */}
      <aside
        className="flex-shrink-0 bg-[var(--color-bg)] transition-all duration-200"
        style={{ width: isNews ? "auto" : "320px" }}
      >
        <WatchlistWidget />
      </aside>

      {/* Centre — news page or symbol detail */}
      <section className="flex-1 min-w-0 bg-[var(--color-bg)]">
        <ChartPanel />
      </section>

      {/* Right sidebar — hidden when news is active */}
      {!isNews && (
        <aside
          className="flex-shrink-0 bg-[var(--color-bg)] transition-all duration-300 overflow-hidden"
          style={{ width: obCollapsed ? "40px" : "280px" }}
        >
          {obCollapsed ? (
            <CollapsedStrip onExpand={() => setObCollapsed(false)} />
          ) : (
            <div className="h-full flex flex-col">
              {/* Collapse button row */}
              <div className="flex items-center justify-end px-2 py-1 border-b border-[var(--color-border)] flex-shrink-0">
                <button
                  onClick={() => setObCollapsed(true)}
                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] transition-colors"
                  title="Collapse Order Book"
                >
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M7 2l4 4-4 4M11 6H1" />
                  </svg>
                </button>
              </div>
              {/* Full order book */}
              <div className="flex-1 overflow-hidden min-h-0">
                <OrderBookPanel />
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
