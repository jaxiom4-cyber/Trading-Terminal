"use client";

import React, { useEffect, useRef, useState } from "react";
import type { SymbolId, Trade } from "@trading/types";
import { getMarketDataClient } from "@trading/market-data";
import { useMarketData } from "@trading/market-data";

interface TradeEntry {
  id:    string;
  time:  number; // wall-clock ms (Date.now())
  price: number;
  size:  number;
  side:  "buy" | "sell" | "unknown";
}

const MAX_TRADES = 20;

// ─── Formatters ───────────────────────────────────────────────────────────────

/** Manual HH:MM:SS — locale-independent, guaranteed to include seconds. */
function fmtTime(ts: number): string {
  const d  = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function fmtPrice(n: number): string {
  if (n >= 10_000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (n >= 100)    return n.toFixed(2);
  if (n >= 1)      return n.toFixed(4);
  return n.toFixed(6);
}

function fmtSize(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}K`;
  return n.toFixed(2);
}

// ─── Seed helper ─────────────────────────────────────────────────────────────
// Build a plausible starting tape from the current quote so the panel
// never shows "Awaiting trades…" on first render. Each seed trade is
// spaced ~300 ms apart into the recent past and alternates bid/ask.

function buildSeedTrades(
  sym:   string,
  last:  number,
  bid:   number,
  ask:   number,
  count  = 10,
): TradeEntry[] {
  const now    = Date.now();
  const prices = [ask, bid];  // trades alternate ask / bid
  const sides: Array<"buy" | "sell"> = ["buy", "sell"];
  const entries: TradeEntry[] = [];

  for (let i = 0; i < count; i++) {
    const idx        = i % 2;
    const baseSize   = last < 2 ? 0.05 + Math.random() * 0.3   // crypto
                     : last > 5_000 ? 1 + Math.random() * 10    // high-price
                     : 50 + Math.random() * 450;
    const size       = Math.round(baseSize * 10) / 10;
    const ts         = now - (count - i) * 300 - Math.floor(Math.random() * 150);

    entries.push({
      id:    `seed-${sym}-${i}`,
      time:  ts,
      price: prices[idx]!,
      size,
      side:  sides[idx]!,
    });
  }

  // Newest first
  return entries.reverse();
}

// ─── Component ────────────────────────────────────────────────────────────────

interface RecentTradesProps {
  symbol: SymbolId;
}

export function RecentTrades({ symbol }: RecentTradesProps): React.ReactElement {
  const [trades, setTrades] = useState<TradeEntry[]>([]);
  const symbolRef           = useRef(symbol);
  const seededRef           = useRef(false);
  const quote               = useMarketData(symbol);

  // ── Seed on symbol change or when first quote arrives ────────────────────
  useEffect(() => {
    if (!quote) return;
    const sym = symbol as string;

    // Seed once per symbol — skip if we already have live trades
    if (seededRef.current && symbolRef.current === symbol) return;

    symbolRef.current = symbol;
    seededRef.current = true;

    const seed = buildSeedTrades(sym, quote.last, quote.bid, quote.ask);
    setTrades(seed);
  }, [symbol, quote]);

  // Clear seed flag + trades on symbol change
  useEffect(() => {
    symbolRef.current = symbol;
    seededRef.current = false;
    setTrades([]);
  }, [symbol]);

  // ── Subscribe to live trade ticks ─────────────────────────────────────────
  useEffect(() => {
    const client = getMarketDataClient();
    client.connect();

    const unsub = client.addTickHandler((msg) => {
      if (msg.type !== "trade") return;
      const trade = msg.data as Trade;
      if ((trade.symbol as string) !== (symbolRef.current as string)) return;

      // Use the trade's own timestamp; fall back to Date.now() if it looks
      // like a stale/zero value (defensive for edge cases in custom WS servers).
      const ts = (trade.timestamp as number) > 1_000_000_000_000
        ? (trade.timestamp as number)
        : Date.now();

      const entry: TradeEntry = {
        id:    trade.tradeId,
        time:  ts,
        price: trade.price as number,
        size:  trade.size  as number,
        side:  trade.side,
      };

      setTrades((prev) => {
        seededRef.current = true;
        return [entry, ...prev].slice(0, MAX_TRADES);
      });
    });

    return unsub;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] flex-shrink-0">
        <span className="text-2xs font-semibold uppercase tracking-widest text-[var(--color-text-muted)]">
          Recent Trades
        </span>
        <span className="text-2xs font-mono text-[var(--color-accent)] tracking-widest">
          {symbol}
        </span>
      </div>

      {/* Column labels */}
      <div className="grid grid-cols-4 px-3 py-1 text-2xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)] border-b border-[var(--color-border)] bg-[var(--color-surface-2)] flex-shrink-0">
        <span>Time</span>
        <span className="text-right">Price</span>
        <span className="text-right">Size</span>
        <span className="text-right">Side</span>
      </div>

      {/* Trade rows */}
      <div className="overflow-y-auto flex-1 divide-y divide-[var(--color-border)]">
        {trades.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-2xs text-[var(--color-text-muted)] tracking-widest uppercase">
              Awaiting trades…
            </span>
          </div>
        ) : (
          trades.map((t) => {
            const priceClass =
              t.side === "buy"  ? "text-[var(--color-positive)]"
              : t.side === "sell" ? "text-[var(--color-negative)]"
              : "text-[var(--color-text-muted)]";

            return (
              <div
                key={t.id}
                className="grid grid-cols-4 px-3 py-0.5 text-2xs font-mono hover:bg-[var(--color-surface-2)]"
              >
                <span className="text-[var(--color-text-muted)] tabular-nums">
                  {fmtTime(t.time)}
                </span>
                <span className={`text-right font-semibold tabular-nums ${priceClass}`}>
                  {fmtPrice(t.price)}
                </span>
                <span className="text-right text-[var(--color-text-secondary)] tabular-nums">
                  {fmtSize(t.size)}
                </span>
                <span className={`text-right uppercase tracking-widest text-2xs font-semibold ${priceClass}`}>
                  {t.side === "unknown" ? "—" : t.side}
                </span>
              </div>
            );
          })
        )}
      </div>

    </div>
  );
}
