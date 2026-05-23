"use client";

import React from "react";
import type { DailyBar } from "@/hooks/useHistoricalData";

interface PriceChartProps {
  bars: DailyBar[];
  loading: boolean;
}

function fmt(n: number): string {
  if (n >= 10000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 1000)  return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 10)    return n.toFixed(2);
  return n.toFixed(4);
}

export function PriceChart({ bars, loading }: PriceChartProps): React.ReactElement {
  if (loading) {
    return (
      <div className="h-32 flex items-center justify-center">
        <span className="text-xs text-[var(--color-text-muted)] animate-pulse tracking-widest uppercase">
          Loading…
        </span>
      </div>
    );
  }

  if (bars.length < 2) {
    return (
      <div className="h-32 flex items-center justify-center">
        <span className="text-xs text-[var(--color-text-muted)]">No data available</span>
      </div>
    );
  }

  const W = 500;
  const H = 115;
  const PAD_LEFT = 58;
  const PAD_RIGHT = 16;
  const PAD_TOP = 18;
  const PAD_BOTTOM = 20;

  const chartW = W - PAD_LEFT - PAD_RIGHT;
  const chartH = H - PAD_TOP - PAD_BOTTOM;

  const closes = bars.map((b) => b.close);
  const minPrice = Math.min(...closes);
  const maxPrice = Math.max(...closes);
  const priceRange = maxPrice - minPrice || 1;

  const isUp = (closes[closes.length - 1] ?? 0) >= (closes[0] ?? 0);
  const lineColor  = isUp ? "#22c55e" : "#ef4444";
  const fillColor  = isUp ? "rgba(34,197,94,0.06)" : "rgba(239,68,68,0.06)";
  const gradientId = `grad-${isUp ? "up" : "dn"}`;

  const xStep = chartW / (bars.length - 1);

  function xOf(i: number): number { return PAD_LEFT + i * xStep; }
  function yOf(p: number): number { return PAD_TOP + chartH - ((p - minPrice) / priceRange) * chartH; }

  function buildLinePath(): string {
    return bars
      .map((b, i) => `${i === 0 ? "M" : "L"} ${xOf(i).toFixed(1)} ${yOf(b.close).toFixed(1)}`)
      .join(" ");
  }

  function buildAreaPath(): string {
    return `${buildLinePath()} L ${xOf(bars.length - 1).toFixed(1)} ${(PAD_TOP + chartH).toFixed(1)} L ${PAD_LEFT} ${(PAD_TOP + chartH).toFixed(1)} Z`;
  }

  const firstClose = closes[0] ?? 1;
  const lastClose  = closes[closes.length - 1] ?? firstClose;
  const fiveDayChg = ((lastClose - firstClose) / firstClose) * 100;
  const chgColour  = fiveDayChg >= 0 ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]";

  const yLabels = [
    { price: maxPrice, y: yOf(maxPrice) },
    { price: (maxPrice + minPrice) / 2, y: yOf((maxPrice + minPrice) / 2) },
    { price: minPrice, y: yOf(minPrice) },
  ];

  return (
    <div className="flex flex-col gap-3">

      {/* 5-day headline */}
      <div className="flex items-center gap-2 px-1">
        <span className="text-2xs text-[var(--color-text-muted)] uppercase tracking-widest">
          5-Day
        </span>
        <span className={`text-base font-mono font-bold tracking-tight ${chgColour}`}>
          {fiveDayChg >= 0 ? "+" : ""}{fiveDayChg.toFixed(2)}%
        </span>
      </div>

      {/* SVG chart */}
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={fillColor} />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </linearGradient>
        </defs>

        {/* Grid lines + Y labels */}
        {yLabels.map(({ price, y }) => (
          <g key={price}>
            <line
              x1={PAD_LEFT} y1={y} x2={W - PAD_RIGHT} y2={y}
              stroke="#1e1e2e" strokeWidth="0.5" strokeDasharray="3 3"
            />
            <text
              x={PAD_LEFT - 5} y={y}
              textAnchor="end" dominantBaseline="middle"
              fontSize="4.5" fill="#5a5a72" fontFamily="monospace"
            >
              {fmt(price)}
            </text>
          </g>
        ))}

        {/* Area */}
        <path d={buildAreaPath()} fill={`url(#${gradientId})`} />

        {/* Line */}
        <path
          d={buildLinePath()}
          fill="none"
          stroke={lineColor}
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Dots */}
        {bars.map((bar, i) => (
          <circle
            key={i}
            cx={xOf(i)} cy={yOf(bar.close)}
            r="1.8"
            fill={lineColor}
            stroke="#111118"
            strokeWidth="0.8"
          />
        ))}

        {/* X-axis day labels — smaller */}
        {bars.map((bar, i) => (
          <text
            key={i}
            x={xOf(i)} y={H - 4}
            textAnchor="middle"
            fontSize="5" fill="#5a5a72" fontFamily="monospace"
            letterSpacing="0.5"
          >
            {bar.label.toUpperCase()}
          </text>
        ))}

        {/* Last price label — anchored left of last point so never clipped */}
        <text
          x={xOf(bars.length - 1) - 6}
          y={Math.max(PAD_TOP - 4, yOf(lastClose) - 6)}
          textAnchor="end"
          fontSize="5" fill={lineColor} fontFamily="monospace" fontWeight="bold"
        >
          {fmt(lastClose)}
        </text>
      </svg>

      {/* Day-by-day % — larger, prominent */}
      <div
        className="grid border-t border-[var(--color-border)] pt-3"
        style={{ gridTemplateColumns: `repeat(${bars.length}, 1fr)` }}
      >
        {bars.map((bar, i) => {
          const prev = i > 0 ? (bars[i - 1]?.close ?? bar.close) : bar.open;
          const chg  = ((bar.close - prev) / prev) * 100;
          const col  = chg >= 0 ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]";
          return (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className="text-2xs font-mono text-[var(--color-text-muted)] tracking-widest">
                {bar.label.toUpperCase()}
              </span>
              <span className={`text-lg font-mono font-semibold tracking-tight ${col}`}>
                {chg >= 0 ? "+" : ""}{chg.toFixed(2)}%
              </span>
            </div>
          );
        })}
      </div>

    </div>
  );
}
