"use client";

import React, { useState } from "react";
import type { SymbolId } from "@trading/types";
import { symbolId } from "@trading/types";
import { useMarketData } from "@trading/market-data";
import { useTerminalStore } from "@/store/terminalStore";
import { useMarketNews } from "@/hooks/useMarketNews";
import { ProChart } from "./ProChart";
import { OrderBookPanel } from "./OrderBookPanel";

// ─── Types ────────────────────────────────────────────────────────────────────

type MobileTab = "watchlist" | "chart" | "book" | "news";

// ─── Symbol categories ────────────────────────────────────────────────────────

type Category = "Stocks" | "Indices" | "FX" | "Crypto" | "Commodities";

const CATEGORIES: Category[] = ["Stocks", "Indices", "FX", "Crypto", "Commodities"];

const CATEGORY_SYMBOLS: Record<Category, SymbolId[]> = {
  Stocks: ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "NFLX", "JPM", "GS", "BAC", "AMD"].map((s) => symbolId(s)) as SymbolId[],
  Indices: ["SPY", "QQQ", "DIA", "IWM", "FTSE", "DAX", "CAC", "NIKKEI", "HSI"].map((s) => symbolId(s)) as SymbolId[],
  FX: ["GBP-USD", "EUR-USD"].map((s) => symbolId(s)) as SymbolId[],
  Crypto: ["BTC-USD", "ETH-USD"].map((s) => symbolId(s)) as SymbolId[],
  Commodities: ["GOLD", "OIL"].map((s) => symbolId(s)) as SymbolId[],
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getDecimals(sym: string): number {
  if (sym === "BTC-USD") return 0;
  if (sym === "GBP-USD" || sym === "EUR-USD") return 4;
  if (["NIKKEI", "DAX", "FTSE", "CAC", "HSI"].includes(sym)) return 0;
  return 2;
}

function fmt(n: number, dec: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
}

function fmtVolume(v: number): string {
  if (v >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(2)}B`;
  if (v >= 1_000_000)     return `${(v / 1_000_000).toFixed(2)}M`;
  if (v >= 1_000)         return `${(v / 1_000).toFixed(1)}K`;
  return v.toFixed(0);
}

function timeAgo(ts: number): string {
  const diff = Math.floor(Date.now() / 1000 - ts);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ─── Mobile Watchlist Row ─────────────────────────────────────────────────────

function MobileWatchlistRow({
  symbol,
  onTap,
}: {
  symbol: SymbolId;
  onTap: () => void;
}): React.ReactElement {
  const quote = useMarketData(symbol);
  const { activeSymbol } = useTerminalStore();
  const isActive = activeSymbol === symbol;
  const sym = symbol as string;
  const dec = getDecimals(sym);

  const changePct = quote?.changePct ?? 0;
  const isUp = changePct >= 0;
  const changeColour = isUp ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]";

  return (
    <button
      onClick={onTap}
      className={[
        "w-full flex items-center justify-between px-4 text-left transition-colors",
        "border-b border-[var(--color-border)]",
        isActive ? "bg-[var(--color-accent-subtle)]" : "active:bg-[var(--color-surface-2)]",
      ].join(" ")}
      style={{ minHeight: "60px" }}
    >
      {/* Left: symbol + name */}
      <div className="flex flex-col gap-0.5">
        <span className="font-mono font-semibold text-[var(--color-text-primary)]" style={{ fontSize: "16px" }}>
          {sym}
        </span>
        {isActive && (
          <span className="text-[var(--color-accent)]" style={{ fontSize: "11px" }}>Selected</span>
        )}
      </div>

      {/* Right: price + change */}
      <div className="flex flex-col items-end gap-0.5">
        <span className="font-mono font-semibold tabular-nums text-[var(--color-text-primary)]" style={{ fontSize: "17px" }}>
          {quote ? fmt(quote.last, dec) : "—"}
        </span>
        <span className={`font-mono tabular-nums font-medium ${changeColour}`} style={{ fontSize: "14px" }}>
          {quote ? `${isUp ? "+" : ""}${changePct.toFixed(2)}%` : "—"}
        </span>
      </div>
    </button>
  );
}

// ─── WATCHLIST SCREEN ─────────────────────────────────────────────────────────

function WatchlistScreen({ onSymbolSelect }: { onSymbolSelect: () => void }): React.ReactElement {
  const [activeCategory, setActiveCategory] = useState<Category>("Stocks");
  const { setActiveSymbol } = useTerminalStore();

  const symbols = CATEGORY_SYMBOLS[activeCategory];

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Category tabs — scrollable horizontal */}
      <div className="flex-shrink-0 flex overflow-x-auto border-b border-[var(--color-border)] bg-[var(--color-surface)] no-scrollbar">
        {CATEGORIES.map((cat) => {
          const isActive = cat === activeCategory;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={[
                "flex-shrink-0 px-4 font-semibold uppercase tracking-wider transition-colors relative",
                isActive
                  ? "text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-muted)]",
              ].join(" ")}
              style={{ minHeight: "44px", fontSize: "13px" }}
            >
              {cat}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--color-accent)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Symbol rows */}
      <div className="flex-1 overflow-y-auto">
        {symbols.map((sym) => (
          <MobileWatchlistRow
            key={sym}
            symbol={sym}
            onTap={() => {
              setActiveSymbol(sym);
              onSymbolSelect();
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ─── CHART SCREEN ─────────────────────────────────────────────────────────────

function ChartScreen(): React.ReactElement {
  const { activeSymbol } = useTerminalStore();
  const quote = useMarketData(activeSymbol);
  const sym = activeSymbol as string;
  const dec = getDecimals(sym);

  const changePct = quote?.changePct ?? 0;
  const isUp = changePct >= 0;
  const changeColour = isUp ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]";

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Price header */}
      <div className="flex-shrink-0 px-4 pt-4 pb-3 border-b border-[var(--color-border)]">
        <div className="flex items-baseline gap-3">
          <span className="font-mono font-bold text-[var(--color-text-primary)]" style={{ fontSize: "28px" }}>
            {quote ? fmt(quote.last, dec) : "—"}
          </span>
          <span className={`font-mono font-semibold ${changeColour}`} style={{ fontSize: "16px" }}>
            {quote ? `${isUp ? "+" : ""}${changePct.toFixed(2)}%` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span className="font-mono font-semibold text-[var(--color-accent)] uppercase" style={{ fontSize: "15px" }}>
            {sym}
          </span>
          {quote && (
            <span className="text-[var(--color-text-muted)]" style={{ fontSize: "13px" }}>
              Bid {fmt(quote.bid, dec)} · Ask {fmt(quote.ask, dec)}
            </span>
          )}
        </div>
      </div>

      {/* Chart — fills remaining space */}
      <div className="flex-1 overflow-hidden min-h-0">
        <ProChart symbol={activeSymbol} />
      </div>

      {/* OHLCV stats — 2 column grid */}
      {quote && (
        <div className="flex-shrink-0 grid grid-cols-2 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
          {[
            { label: "Open",   value: fmt(quote.open, dec) },
            { label: "High",   value: fmt(quote.high, dec) },
            { label: "Low",    value: fmt(quote.low,  dec) },
            { label: "VWAP",   value: fmt(quote.vwap, dec) },
            { label: "Volume", value: fmtVolume(quote.volume) },
            { label: "Last",   value: fmt(quote.last, dec) },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col px-4 py-2.5 border-b border-r border-[var(--color-border)] last:border-r-0">
              <span className="uppercase tracking-wider text-[var(--color-text-muted)]" style={{ fontSize: "11px" }}>
                {label}
              </span>
              <span className="font-mono font-medium tabular-nums text-[var(--color-text-primary)]" style={{ fontSize: "15px" }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── ORDER BOOK SCREEN ────────────────────────────────────────────────────────

function BookScreen(): React.ReactElement {
  return (
    <div className="h-full overflow-hidden">
      <OrderBookPanel />
    </div>
  );
}

// ─── NEWS SCREEN ─────────────────────────────────────────────────────────────

function NewsScreen(): React.ReactElement {
  const items = useMarketNews();

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 flex items-center gap-2 px-4 border-b border-[var(--color-border)]" style={{ minHeight: "48px" }}>
        <span className="w-2 h-2 rounded-full bg-[var(--color-accent)] animate-pulse flex-shrink-0" />
        <span className="font-semibold uppercase tracking-widest text-[var(--color-text-primary)]" style={{ fontSize: "13px" }}>
          Live Market News
        </span>
        <span className="text-[var(--color-text-muted)] ml-auto" style={{ fontSize: "13px" }}>
          {items.length} stories
        </span>
      </div>

      {/* Articles */}
      <div className="flex-1 overflow-y-auto divide-y divide-[var(--color-border)]">
        {items.map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block px-4 py-4 active:bg-[var(--color-surface-2)] transition-colors"
          >
            <div className="flex items-center gap-2 mb-2">
              <span className="font-semibold uppercase text-[var(--color-accent)]" style={{ fontSize: "12px" }}>
                {item.source}
              </span>
              <span className="text-[var(--color-text-muted)]" style={{ fontSize: "12px" }}>
                {timeAgo(item.datetime)}
              </span>
            </div>
            <p className="leading-snug text-[var(--color-text-primary)]" style={{ fontSize: "16px" }}>
              {item.headline}
            </p>
          </a>
        ))}
      </div>
    </div>
  );
}

// ─── BOTTOM TAB BAR ───────────────────────────────────────────────────────────

const TAB_ICONS: Record<MobileTab, React.ReactElement> = {
  watchlist: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="14" height="3" rx="1" />
      <rect x="3" y="8.5" width="14" height="3" rx="1" />
      <rect x="3" y="14" width="14" height="3" rx="1" />
    </svg>
  ),
  chart: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="2,14 7,9 11,12 18,5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="2" y1="17" x2="18" y2="17" />
    </svg>
  ),
  book: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="4" width="6" height="2.5" rx="0.5" />
      <rect x="11" y="4" width="6" height="2.5" rx="0.5" />
      <rect x="3" y="8.75" width="6" height="2.5" rx="0.5" />
      <rect x="11" y="8.75" width="6" height="2.5" rx="0.5" />
      <rect x="3" y="13.5" width="6" height="2.5" rx="0.5" />
      <rect x="11" y="13.5" width="6" height="2.5" rx="0.5" />
    </svg>
  ),
  news: (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="14" height="14" rx="2" />
      <line x1="6" y1="7" x2="14" y2="7" />
      <line x1="6" y1="10" x2="14" y2="10" />
      <line x1="6" y1="13" x2="10" y2="13" />
    </svg>
  ),
};

const TAB_LABELS: Record<MobileTab, string> = {
  watchlist: "Watchlist",
  chart:     "Chart",
  book:      "Order Book",
  news:      "News",
};

// ─── MAIN MOBILE LAYOUT ───────────────────────────────────────────────────────

export function MobileLayout(): React.ReactElement {
  const [activeTab, setActiveTab] = useState<MobileTab>("watchlist");

  function goToChart() {
    setActiveTab("chart");
  }

  return (
    <div className="flex flex-col h-full overflow-hidden bg-[var(--color-bg)]">

      {/* Screen content */}
      <div className="flex-1 overflow-hidden min-h-0">
        {activeTab === "watchlist" && <WatchlistScreen onSymbolSelect={goToChart} />}
        {activeTab === "chart"     && <ChartScreen />}
        {activeTab === "book"      && <BookScreen />}
        {activeTab === "news"      && <NewsScreen />}
      </div>

      {/* Bottom tab bar */}
      <nav
        className="flex-shrink-0 flex items-stretch border-t border-[var(--color-border)] bg-[var(--color-surface)]"
        style={{ paddingBottom: "env(safe-area-inset-bottom)", minHeight: "56px" }}
      >
        {(["watchlist", "chart", "book", "news"] as MobileTab[]).map((tab) => {
          const isActive = tab === activeTab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={[
                "flex-1 flex flex-col items-center justify-center gap-1 transition-colors",
                isActive
                  ? "text-[var(--color-accent)]"
                  : "text-[var(--color-text-muted)] active:text-[var(--color-text-secondary)]",
              ].join(" ")}
              style={{ minHeight: "56px" }}
            >
              {TAB_ICONS[tab]}
              <span className="font-medium" style={{ fontSize: "10px", letterSpacing: "0.05em" }}>
                {TAB_LABELS[tab]}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
