"use client";

import React, { memo } from "react";
import type { SymbolId } from "@trading/types";
import { useMarketData } from "@trading/market-data";
import { PriceCell } from "@trading/ui";
import { useTerminalStore } from "@/store/terminalStore";
import { useYTDData } from "@/hooks/useYTDData";
import { useHistoricalData } from "@/hooks/useHistoricalData";

interface WatchlistRowProps {
  symbol: SymbolId;
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

interface SparklineProps {
  closes: number[];
}

function Sparkline({ closes }: SparklineProps): React.ReactElement | null {
  if (closes.length < 2) return null;

  const W = 60;
  const H = 20;
  const PAD = 2;
  const chartW = W - PAD * 2;
  const chartH = H - PAD * 2;

  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const range = max - min || 1;
  const isUp = closes[closes.length - 1]! >= closes[0]!;
  const color = isUp ? "#4caf7d" : "#e05c5c";

  const xStep = chartW / (closes.length - 1);
  const xOf = (i: number) => PAD + i * xStep;
  const yOf = (v: number) => PAD + chartH - ((v - min) / range) * chartH;

  const points = closes
    .map((c, i) => `${xOf(i).toFixed(1)},${yOf(c).toFixed(1)}`)
    .join(" ");

  // Area fill path
  const areaPoints =
    `${PAD},${H - PAD} ` +
    closes.map((c, i) => `${xOf(i).toFixed(1)},${yOf(c).toFixed(1)}`).join(" ") +
    ` ${PAD + chartW},${H - PAD}`;

  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: "block", flexShrink: 0 }}>
      <polygon points={areaPoints} fill={color} opacity="0.12" />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function WatchlistRowInner({ symbol }: WatchlistRowProps): React.ReactElement {
  const quote                             = useMarketData(symbol);
  const { activeSymbol, setActiveSymbol } = useTerminalStore();
  const isActive                          = activeSymbol === symbol;
  const ytd                               = useYTDData(symbol);
  const { bars }                          = useHistoricalData(symbol);

  const changePct = quote?.changePct ?? 0;
  const dayClass  =
    changePct > 0 ? "text-[var(--color-positive)]"
    : changePct < 0 ? "text-[var(--color-negative)]"
    : "text-[var(--color-text-muted)]";

  const ytdClass =
    (ytd ?? 0) > 0 ? "text-[var(--color-positive)]"
    : (ytd ?? 0) < 0 ? "text-[var(--color-negative)]"
    : "text-[var(--color-text-muted)]";

  const decimals = getDecimalsForSymbol(symbol);
  const closes   = bars.map((b) => b.close);

  return (
    <div
      className={[
        "flex items-center justify-between",
        "px-3 py-2 gap-2",
        "transition-colors duration-100",
        "cursor-pointer",
        isActive
          ? "bg-[var(--color-accent-subtle)] border-l-2 border-[var(--color-accent)]"
          : "hover:bg-[var(--color-surface-2)] border-l-2 border-transparent",
      ].join(" ")}
      role="row"
      onClick={() => setActiveSymbol(symbol)}
    >
      {/* Symbol */}
      <span
        className="font-mono text-xs font-medium text-[var(--color-text-primary)] w-14 shrink-0 truncate"
        title={symbol}
      >
        {symbol}
      </span>

      {/* Sparkline */}
      <div className="flex-shrink-0 opacity-80">
        <Sparkline closes={closes} />
      </div>

      {/* Last price */}
      <span className="flex-1 text-right">
        {quote ? (
          <PriceCell value={quote.last} decimals={decimals} />
        ) : (
          <span className="text-[var(--color-text-muted)]">—</span>
        )}
      </span>

      {/* Day% — coloured; YTD% — muted secondary */}
      <div className="w-16 shrink-0 flex flex-col items-end gap-0.5">
        <span className={`font-mono tabular-nums text-xs ${dayClass}`}>
          {quote ? `${changePct >= 0 ? "+" : ""}${changePct.toFixed(2)}%` : "—"}
        </span>
        <span className="font-mono tabular-nums text-2xs text-[var(--color-text-muted)]">
          {ytd != null ? `${ytd >= 0 ? "+" : ""}${ytd.toFixed(1)}%Y` : ""}
        </span>
      </div>
    </div>
  );
}

export const WatchlistRow = memo(WatchlistRowInner);

function getDecimalsForSymbol(symbol: SymbolId): number {
  if (symbol === "BTC-USD") return 0;
  if (symbol === "ETH-USD") return 2;
  if (symbol === "GBP-USD" || symbol === "EUR-USD") return 4;
  if (["NIKKEI", "DAX", "FTSE", "CAC", "HSI"].includes(symbol as string)) return 0;
  return 2;
}
