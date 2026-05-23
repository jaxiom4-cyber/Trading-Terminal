"use client";

import React from "react";
import type { SymbolId } from "@trading/types";
import { useMarketData } from "@trading/market-data";
import { PriceCell, Badge } from "@trading/ui";
import { CentreTabs } from "./CentreTabs";
import { TermLabel } from "./TermTooltip";

function fmt(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function fmtVolume(volume: number): string {
  if (volume >= 1_000_000_000) return `${(volume / 1_000_000_000).toFixed(2)}B`;
  if (volume >= 1_000_000)     return `${(volume / 1_000_000).toFixed(2)}M`;
  if (volume >= 1_000)         return `${(volume / 1_000).toFixed(1)}K`;
  return volume.toFixed(2);
}

function getDecimals(symbol: SymbolId): number {
  if (symbol === "BTC-USD") return 0;
  if (symbol === "GBP-USD" || symbol === "EUR-USD") return 4;
  if (["NIKKEI", "DAX", "FTSE", "CAC", "HSI"].includes(symbol as string)) return 0;
  return 2;
}

interface StatBlockProps {
  label:      string;
  value:      React.ReactNode;
  valueClass?: string;
  tooltip?:   string;
}

function StatBlock({ label, value, valueClass = "", tooltip }: StatBlockProps): React.ReactElement {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-2xs uppercase tracking-widest text-[var(--color-text-muted)]">
        {tooltip ? <TermLabel termKey={tooltip}>{label}</TermLabel> : label}
      </span>
      <span className={`text-xs font-mono text-[var(--color-text-primary)] ${valueClass}`}>
        {value}
      </span>
    </div>
  );
}

interface SymbolDetailProps {
  symbol: SymbolId;
}

export function SymbolDetail({ symbol }: SymbolDetailProps): React.ReactElement {
  const quote = useMarketData(symbol);
  const decimals = getDecimals(symbol);

  const changePct = quote?.changePct ?? 0;
  const isPositive = changePct >= 0;
  const changeColour = isPositive ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]";
  const spread = quote ? quote.ask - quote.bid : 0;
  const spreadBps = quote ? ((spread / quote.last) * 10000).toFixed(1) : "—";

  // Day range pct position for the marker (0–100)
  const rangePct = quote && quote.high !== quote.low
    ? Math.min(100, Math.max(0, ((quote.last - quote.low) / (quote.high - quote.low)) * 100))
    : 0;

  return (
    <div className="h-full flex flex-col bg-[var(--color-bg)] overflow-hidden">

      {/* ── Hero header ──────────────────────────────────────────────── */}
      <div className="px-6 pt-5 pb-5 border-b border-[var(--color-border)] flex-shrink-0">

        <div className="flex items-center gap-3 mb-3">
          <h1 className="text-lg font-mono font-semibold tracking-widest text-[var(--color-text-primary)] uppercase">
            {symbol}
          </h1>
          <Badge variant="live">Live</Badge>
        </div>

        <div className="flex items-end gap-4">
          {quote ? (
            <>
              <span className="text-3xl font-mono font-semibold tracking-tight text-[var(--color-text-primary)] leading-none">
                {fmt(quote.last, decimals)}
              </span>
              <span className={`text-sm font-mono mb-0.5 ${changeColour}`}>
                {isPositive ? "+" : ""}{fmt(quote.changeAbs, decimals)}&nbsp;
                ({isPositive ? "+" : ""}{changePct.toFixed(2)}%)
              </span>
            </>
          ) : (
            <span className="text-3xl font-mono text-[var(--color-text-muted)]">—</span>
          )}
        </div>

        {quote && (
          <div className="flex items-center gap-4 mt-3">
            <div className="flex items-center gap-1.5">
              <span className="text-2xs uppercase tracking-widest text-[var(--color-text-muted)]"><TermLabel termKey="BID">Bid</TermLabel></span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {fmt(quote.bid, decimals)}
              </span>
            </div>
            <span className="text-[var(--color-border-light)] select-none">·</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xs uppercase tracking-widest text-[var(--color-text-muted)]"><TermLabel termKey="ASK">Ask</TermLabel></span>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {fmt(quote.ask, decimals)}
              </span>
            </div>
            <span className="text-[var(--color-border-light)] select-none">·</span>
            <div className="flex items-center gap-1.5">
              <span className="text-2xs uppercase tracking-widest text-[var(--color-text-muted)]"><TermLabel termKey="SPREAD">Spread</TermLabel></span>
              <span className="text-xs font-mono text-[var(--color-text-muted)]">
                {fmt(spread, decimals)} <span className="text-2xs">({spreadBps} bps)</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── Session stats ─────────────────────────────────────────────── */}
      <div className="px-6 py-4 border-b border-[var(--color-border)] flex-shrink-0">
        <div className="grid grid-cols-6 gap-4">
          <StatBlock label="Open"   value={quote ? fmt(quote.open, decimals) : "—"} tooltip="OPEN"   />
          <StatBlock label="High"   value={quote ? fmt(quote.high, decimals) : "—"} tooltip="HIGH"   />
          <StatBlock label="Low"    value={quote ? fmt(quote.low,  decimals) : "—"} tooltip="LOW"    />
          <StatBlock label="VWAP"   value={quote ? fmt(quote.vwap, decimals) : "—"} tooltip="VWAP"   />
          <StatBlock label="Volume" value={quote ? fmtVolume(quote.volume) : "—"}   tooltip="VOLUME" />
          <StatBlock
            label="Last"
            value={quote ? <PriceCell value={quote.last} decimals={decimals} /> : "—"}
            tooltip="LAST"
          />
        </div>
      </div>

      {/* ── Day range bar ─────────────────────────────────────────────── */}
      {quote && (
        <div className="px-6 py-4 border-b border-[var(--color-border)] flex-shrink-0">
          <span className="text-2xs uppercase tracking-widest text-[var(--color-text-muted)] block mb-2.5">
            <TermLabel termKey="DAY_RANGE">Day Range</TermLabel>
          </span>
          <div className="flex items-center gap-3">
            {/* Low */}
            <span className="text-xs font-mono text-[var(--color-text-muted)] w-20 shrink-0 text-left">
              {fmt(quote.low, decimals)}
            </span>

            {/* Bar — thinner, calmer */}
            <div className="relative flex-1 h-1 bg-[var(--color-border)] rounded-full">
              <div
                className="absolute inset-y-0 left-0 bg-[var(--color-border-light)] rounded-full"
                style={{ width: `${rangePct}%` }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[var(--color-accent)] border border-[var(--color-bg)]"
                style={{ left: `calc(${rangePct}% - 5px)` }}
              />
            </div>

            {/* High */}
            <span className="text-xs font-mono text-[var(--color-text-muted)] w-20 shrink-0 text-right">
              {fmt(quote.high, decimals)}
            </span>
          </div>

          {/* Current price label under marker */}
          <div className="relative mt-1.5" style={{ paddingLeft: "5rem", paddingRight: "5rem" }}>
            <span
              className="absolute text-2xs font-mono text-[var(--color-text-secondary)] -translate-x-1/2"
              style={{ left: `${rangePct}%` }}
            >
              {fmt(quote.last, decimals)}
            </span>
            <span className="invisible text-2xs">0</span>
          </div>
        </div>
      )}

      {/* ── Tabbed centre panel (Chart / Overview / News / Technicals / Trades) */}
      <div className="flex-1 overflow-hidden min-h-0">
        <CentreTabs symbol={symbol} />
      </div>

    </div>
  );
}
