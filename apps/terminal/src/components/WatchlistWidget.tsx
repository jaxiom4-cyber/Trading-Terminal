"use client";

import React, { useState } from "react";
import { WatchlistRow } from "./WatchlistRow";
import { useTerminalStore } from "@/store/terminalStore";
import { symbolId } from "@trading/types";
import type { SymbolId } from "@trading/types";

type Category = "News" | "Stocks" | "Indices" | "FX" | "Crypto" | "Commodities";

const CATEGORIES: Category[] = ["News", "Stocks", "Indices", "FX", "Crypto", "Commodities"];

const CATEGORY_SYMBOLS: Record<Exclude<Category, "News">, SymbolId[]> = {
  Stocks: [
    "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA",
    "NVDA", "META", "NFLX", "JPM", "GS", "BAC", "AMD",
  ].map((s) => symbolId(s)) as SymbolId[],

  Indices: [
    "SPY", "QQQ", "DIA", "IWM",
    "FTSE", "DAX", "CAC", "NIKKEI", "HSI",
  ].map((s) => symbolId(s)) as SymbolId[],

  FX: ["GBP-USD", "EUR-USD"].map((s) => symbolId(s)) as SymbolId[],

  Crypto: ["BTC-USD", "ETH-USD"].map((s) => symbolId(s)) as SymbolId[],

  Commodities: ["GOLD", "OIL"].map((s) => symbolId(s)) as SymbolId[],
};

export function WatchlistWidget(): React.ReactElement {
  const [active, setActive] = useState<Category>("Stocks");
  const { setActiveView } = useTerminalStore();

  function handleCategoryClick(cat: Category) {
    setActive(cat);
    if (cat === "News") setActiveView("news");
  }

  const symbols = active !== "News" ? CATEGORY_SYMBOLS[active] : [];

  return (
    <div className="h-full flex border-r border-[var(--color-border)]">

      {/* Vertical category tabs */}
      <div className="flex flex-col border-r border-[var(--color-border)] bg-[var(--color-surface-2)] flex-shrink-0">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            onClick={() => handleCategoryClick(cat)}
            className={[
              "px-3 py-3 text-2xs font-semibold uppercase tracking-wider text-left whitespace-nowrap",
              "border-l-2 transition-colors duration-100",
              active === cat
                ? "border-[var(--color-accent)] text-[var(--color-accent)] bg-[var(--color-accent-subtle)]"
                : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-3)]",
            ].join(" ")}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Symbol list — hidden when News is active (full centre panel takes over) */}
      {active !== "News" && (
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between px-2 py-1 gap-1 text-2xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] border-b border-[var(--color-border)] bg-[var(--color-surface-2)] flex-shrink-0">
            <span className="w-16 shrink-0">Symbol</span>
            <span className="flex-1 text-right">Last</span>
            <span className="w-16 text-right shrink-0">Day / YTD</span>
          </div>
          <div className="overflow-y-auto flex-1 divide-y divide-[var(--color-border)]">
            {symbols.map((sym) => (
              <WatchlistRow key={sym} symbol={sym} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
