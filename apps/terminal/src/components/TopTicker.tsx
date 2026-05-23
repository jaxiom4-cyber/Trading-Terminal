"use client";

import React from "react";
import { symbolId } from "@trading/types";
import { useMarketNews } from "@/hooks/useMarketNews";
import { useTickerQuote } from "@/hooks/useTickerQuote";

// ── Live index price pill ─────────────────────────────────────────────────────

const TICKER_SYMBOLS = [
  { id: symbolId("SPY"),     label: "S&P 500", decimals: 2 },
  { id: symbolId("QQQ"),     label: "NASDAQ",  decimals: 2 },
  { id: symbolId("DIA"),     label: "DOW",     decimals: 2 },
  { id: symbolId("IWM"),     label: "R2000",   decimals: 2 },
  { id: symbolId("BTC-USD"), label: "BTC",     decimals: 0 },
  { id: symbolId("GBP-USD"), label: "GBP/USD", decimals: 4 },
] as const;

function IndexPill({
  id,
  label,
  decimals,
}: {
  id:       (typeof TICKER_SYMBOLS)[number]["id"];
  label:    string;
  decimals: number;
}) {
  const snap = useTickerQuote(id);
  if (!snap) return null;

  const up          = snap.changePct >= 0;
  const changeClass = up
    ? "text-[var(--color-positive)]"
    : "text-[var(--color-negative)]";

  const priceStr = snap.price.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  const pctStr = `${up ? "+" : ""}${snap.changePct.toFixed(2)}%`;

  return (
    <div className="flex items-center gap-2 px-3 border-r border-[var(--color-border)] h-full flex-shrink-0">
      <span className="text-2xs font-mono text-[var(--color-text-muted)] tracking-wider">
        {label}
      </span>
      <span className="text-2xs font-mono text-[var(--color-text-primary)] tabular-nums">
        {priceStr}
      </span>
      <span className={`text-2xs font-mono tabular-nums ${changeClass}`}>
        {pctStr}
      </span>
    </div>
  );
}

// ── Main ticker bar ───────────────────────────────────────────────────────────

export function TopTicker(): React.ReactElement {
  const news = useMarketNews();

  const tickerSegments = news.map(
    (item) => `${item.source.toUpperCase()}  ${item.headline}`,
  );

  return (
    <div className="h-7 flex items-center border-b border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden flex-shrink-0">

      {/* Live index prices — fixed left */}
      {TICKER_SYMBOLS.map((s) => (
        <IndexPill key={s.id} id={s.id} label={s.label} decimals={s.decimals} />
      ))}

      {/* News label */}
      <div className="flex-shrink-0 flex items-center gap-1.5 px-3 border-r border-[var(--color-border)] h-full">
        <span className="block w-1 h-1 rounded-full bg-[var(--color-text-muted)]" />
        <span className="text-2xs font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
          News
        </span>
      </div>

      {/* Scrolling news */}
      <div className="flex-1 overflow-hidden min-w-0">
        <div className="ticker-track">
          {[0, 1].map((copy) => (
            <span key={copy} aria-hidden={copy === 1}>
              {tickerSegments.map((seg, i) => (
                <span key={i} className="inline-flex items-center">
                  {i > 0 && (
                    <span className="mx-4 text-[var(--color-border)]">·</span>
                  )}
                  <span className="text-2xs font-mono text-[var(--color-text-muted)]">
                    {seg}
                  </span>
                </span>
              ))}
              <span className="mx-6 text-[var(--color-border)]">· · ·</span>
            </span>
          ))}
        </div>
      </div>

    </div>
  );
}
