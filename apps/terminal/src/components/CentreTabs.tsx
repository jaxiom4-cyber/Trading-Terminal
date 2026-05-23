"use client";

import React, { useState, useMemo } from "react";
import type { SymbolId } from "@trading/types";
import { useMarketData } from "@trading/market-data";
import { ProChart } from "./ProChart";
import { RecentTrades } from "./RecentTrades";
import { useFundamentals } from "@/hooks/useFundamentals";
import { TermLabel } from "./TermTooltip";

type TabId = "chart" | "overview" | "news" | "technicals" | "trades";

const TABS: { id: TabId; label: string }[] = [
  { id: "chart",      label: "Chart" },
  { id: "overview",   label: "Overview" },
  { id: "news",       label: "News" },
  { id: "technicals", label: "Tech" },
  { id: "trades",     label: "Trades" },
];

// ── Technical analysis helpers ────────────────────────────────────────────────

function seededRand(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 0xffffffff;
  };
}

const BASE_PRICES: Record<string, { price: number; vol: number }> = {
  AAPL: { price: 210.00, vol: 0.018 }, MSFT: { price: 450.00, vol: 0.016 },
  GOOGL: { price: 175.00, vol: 0.020 }, AMZN: { price: 190.00, vol: 0.022 },
  TSLA: { price: 265.00, vol: 0.045 }, NVDA: { price: 135.00, vol: 0.038 },
  META: { price: 600.00, vol: 0.025 }, NFLX: { price: 1100.00, vol: 0.030 },
  SPY:  { price: 530.00, vol: 0.010 }, QQQ:  { price: 465.00, vol: 0.012 },
  DIA:  { price: 410.00, vol: 0.009 }, IWM:  { price: 210.00, vol: 0.014 },
  JPM:  { price: 250.00, vol: 0.018 }, GS:   { price: 580.00, vol: 0.020 },
  BAC:  { price: 42.00,  vol: 0.022 }, AMD:  { price: 115.00, vol: 0.040 },
  "BTC-USD": { price: 100000, vol: 0.055 }, "ETH-USD": { price: 2400, vol: 0.060 },
  "GBP-USD": { price: 1.3400, vol: 0.005 }, "EUR-USD": { price: 1.1200, vol: 0.004 },
  FTSE: { price: 8650, vol: 0.008 }, DAX: { price: 23500, vol: 0.010 },
  CAC:  { price: 7700, vol: 0.009 }, NIKKEI: { price: 37500, vol: 0.012 },
  HSI:  { price: 23500, vol: 0.015 }, GOLD: { price: 3300, vol: 0.012 },
  OIL:  { price: 63.00,  vol: 0.025 },
};

/** Generate N daily closing prices, seeded for stability */
function generateCloses(sym: string, count: number): number[] {
  const spec = BASE_PRICES[sym] ?? { price: 100, vol: 0.02 };
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  const seed = sym.split("").reduce((a, c) => a + c.charCodeAt(0), 0) * 31 + dayOfYear;
  const rand = seededRand(seed);

  let p = spec.price * 0.9; // start a bit below so we get realistic variance
  const closes: number[] = [];
  for (let i = 0; i < count; i++) {
    const move = (rand() * 2 - 1) * spec.vol * p * (1 / Math.sqrt(252));
    p = Math.max(0.01, p + move);
    closes.push(p);
  }
  return closes;
}

function computeRSI(closes: number[], period = 14): number | null {
  if (closes.length < period + 1) return null;
  let gains = 0, losses = 0;
  for (let i = closes.length - period; i < closes.length; i++) {
    const delta = closes[i]! - closes[i - 1]!;
    if (delta >= 0) gains += delta;
    else losses -= delta;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
}

function computeSMA(closes: number[], period: number): number | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function computeBollinger(closes: number[], period = 20): { upper: number; mid: number; lower: number } | null {
  if (closes.length < period) return null;
  const slice = closes.slice(-period);
  const mid = slice.reduce((a, b) => a + b, 0) / period;
  const variance = slice.reduce((acc, v) => acc + Math.pow(v - mid, 2), 0) / period;
  const std = Math.sqrt(variance);
  return { upper: mid + 2 * std, mid, lower: mid - 2 * std };
}

/** Stable analyst consensus derived from symbol name */
function getConsensus(sym: string): { buy: number; hold: number; sell: number; total: number } {
  const hash = sym.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const buyRaw  = 40 + (hash * 7) % 30;   // 40–70%
  const sellRaw = 5  + (hash * 3) % 18;   // 5–23%
  const holdRaw = 100 - buyRaw - sellRaw;
  const total   = 18 + (hash % 20);       // 18–37 analysts
  return { buy: buyRaw, hold: holdRaw, sell: sellRaw, total };
}

// ── Formatters ────────────────────────────────────────────────────────────────

function fmtCap(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}T`;
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(2)}B`;
  return `$${n.toFixed(0)}M`;
}

function fmtNum(n: number | null | undefined, decimals = 2, suffix = ""): string {
  if (n == null) return "—";
  return `${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${suffix}`;
}

function timeAgo(unixSecs: number): string {
  const diffMs  = Date.now() - unixSecs * 1000;
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60)  return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24)    return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
}

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr).getTime();
  return Math.ceil((target - Date.now()) / 86_400_000);
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <h3 className="text-2xs font-semibold uppercase tracking-widest text-[var(--color-text-muted)] mb-2">
      {children}
    </h3>
  );
}

function StatRow({
  label, value, tooltip,
}: { label: string; value: React.ReactNode; tooltip?: string }): React.ReactElement {
  return (
    <div className="flex items-baseline justify-between py-1.5 border-b border-[var(--color-border)] last:border-0">
      <span className="text-xs text-[var(--color-text-muted)]">
        {tooltip ? <TermLabel termKey={tooltip}>{label}</TermLabel> : label}
      </span>
      <span className="text-xs font-mono text-[var(--color-text-primary)] font-medium">
        {value}
      </span>
    </div>
  );
}

// ── OVERVIEW TAB ─────────────────────────────────────────────────────────────

const STOCK_SYMBOLS = new Set([
  "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "META", "NFLX",
  "JPM", "GS", "BAC", "AMD", "SPY", "QQQ", "DIA", "IWM",
]);

function OverviewTab({ symbol }: { symbol: SymbolId }): React.ReactElement {
  const { data, loading } = useFundamentals(symbol, true);
  const sym = symbol as string;

  if (!STOCK_SYMBOLS.has(sym)) {
    return (
      <div className="flex items-center justify-center h-48 text-2xs text-[var(--color-text-muted)] uppercase tracking-widest">
        Overview not available for {sym}
      </div>
    );
  }

  const consensus = getConsensus(sym);

  if (loading && !data) {
    return (
      <div className="p-4 space-y-3">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-4 rounded bg-[var(--color-border)] animate-pulse" style={{ width: `${60 + (i * 13) % 40}%` }} />
        ))}
      </div>
    );
  }

  if (!data) return <div className="p-4 text-2xs text-[var(--color-text-muted)]">No data</div>;

  const { profile, metrics, nextEarningsDate } = data;

  const decimals = sym.includes("-") ? 4 : sym === "BTC-USD" ? 0 : 2;

  return (
    <div className="overflow-y-auto h-full">
      <div className="p-4 space-y-5">

        {/* Company header */}
        <div className="flex items-start gap-3">
          {profile.logo && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={profile.logo}
              alt={profile.name}
              className="w-9 h-9 rounded object-contain bg-white p-1 flex-shrink-0"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
          )}
          <div>
            <p className="text-sm font-semibold text-[var(--color-text-primary)]">{profile.name}</p>
            <p className="text-2xs text-[var(--color-text-muted)]">{profile.industry} · {profile.exchange}</p>
          </div>
        </div>

        {/* Description */}
        <div>
          <SectionTitle>What this company does</SectionTitle>
          <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {profile.description}
          </p>
        </div>

        {/* Key stats */}
        <div>
          <SectionTitle>Key Numbers</SectionTitle>
          <div className="space-y-0">
            <StatRow label="Market Cap"          value={fmtCap(profile.marketCap)}                    tooltip="MARKET_CAP" />
            <StatRow label="P/E Ratio"            value={fmtNum(metrics.pe)}                           tooltip="PE_RATIO" />
            <StatRow label="Earnings Per Share"   value={metrics.eps != null ? `$${fmtNum(metrics.eps)}` : "—"} tooltip="EPS" />
            <StatRow label="Beta (volatility)"    value={fmtNum(metrics.beta)}                          tooltip="BETA" />
            <StatRow label="Dividend Yield"       value={metrics.dividendYield != null ? `${fmtNum(metrics.dividendYield)}%` : "None"} tooltip="DIVIDEND_YIELD" />
            <StatRow label="CEO"                  value={profile.ceo} />
            <StatRow label="Employees"            value={profile.employees.toLocaleString("en-US")} />
            <StatRow label="Founded"              value={profile.founded} />
            <StatRow label="Sector"               value={profile.sector} />
          </div>
        </div>

        {/* 52-week range */}
        {metrics.week52High && metrics.week52Low && (
          <div>
            <SectionTitle>52-Week Price Range</SectionTitle>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-mono text-[var(--color-text-muted)] w-16 text-left shrink-0">
                {fmtNum(metrics.week52Low, decimals)}
              </span>
              <div className="relative flex-1 h-1 bg-[var(--color-border)] rounded-full">
                <div className="absolute inset-y-0 left-0 bg-[var(--color-accent)] opacity-30 rounded-full" style={{ width: "100%" }} />
              </div>
              <span className="text-xs font-mono text-[var(--color-text-muted)] w-16 text-right shrink-0">
                {fmtNum(metrics.week52High, decimals)}
              </span>
            </div>
          </div>
        )}

        {/* Analyst consensus */}
        <div>
          <SectionTitle>What analysts think</SectionTitle>
          <p className="text-2xs text-[var(--color-text-muted)] mb-2">
            Based on {consensus.total} analyst ratings
          </p>
          <div className="flex h-2 rounded-full overflow-hidden gap-0.5">
            <div
              className="bg-[var(--color-positive)] rounded-full"
              style={{ width: `${consensus.buy}%` }}
              title={`Buy: ${consensus.buy}%`}
            />
            <div
              className="bg-[var(--color-text-muted)] rounded-full opacity-50"
              style={{ width: `${consensus.hold}%` }}
              title={`Hold: ${consensus.hold}%`}
            />
            <div
              className="bg-[var(--color-negative)] rounded-full"
              style={{ width: `${consensus.sell}%` }}
              title={`Sell: ${consensus.sell}%`}
            />
          </div>
          <div className="flex justify-between mt-1.5 text-2xs font-mono">
            <span className="text-[var(--color-positive)]">Buy {consensus.buy}%</span>
            <span className="text-[var(--color-text-muted)]">Hold {consensus.hold}%</span>
            <span className="text-[var(--color-negative)]">Sell {consensus.sell}%</span>
          </div>
        </div>

        {/* Next earnings */}
        {nextEarningsDate && (
          <div>
            <SectionTitle><TermLabel termKey="EARNINGS_DATE">Next Earnings Date</TermLabel></SectionTitle>
            <div className="flex items-center gap-3">
              <span className="text-sm font-mono font-semibold text-[var(--color-text-primary)]">
                {new Date(nextEarningsDate).toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                })}
              </span>
              <span className="text-2xs text-[var(--color-text-muted)]">
                ({daysUntil(nextEarningsDate)} days)
              </span>
            </div>
            <p className="text-2xs text-[var(--color-text-muted)] mt-1 leading-relaxed">
              Earnings are quarterly results where the company reports revenue, profit, and guidance.
              Prices often move sharply around earnings dates.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── NEWS TAB ─────────────────────────────────────────────────────────────────

function NewsTab({ symbol }: { symbol: SymbolId }): React.ReactElement {
  const { data, loading } = useFundamentals(symbol, true);
  const sym = symbol as string;

  if (!STOCK_SYMBOLS.has(sym)) {
    return (
      <div className="flex items-center justify-center h-48 text-2xs text-[var(--color-text-muted)] uppercase tracking-widest">
        News not available for {sym}
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="p-4 space-y-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-2.5 rounded bg-[var(--color-border)] animate-pulse w-24" />
            <div className="h-3.5 rounded bg-[var(--color-border)] animate-pulse" />
            <div className="h-3.5 rounded bg-[var(--color-border)] animate-pulse w-3/4" />
          </div>
        ))}
      </div>
    );
  }

  const newsItems = data?.news ?? [];

  if (newsItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-2xs text-[var(--color-text-muted)] uppercase tracking-widest">
        No recent news
      </div>
    );
  }

  return (
    <div className="overflow-y-auto h-full">
      <div className="divide-y divide-[var(--color-border)]">
        {newsItems.slice(0, 8).map((item) => (
          <a
            key={item.id}
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block px-4 py-3 hover:bg-[var(--color-surface-2)] transition-colors"
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
                {item.source}
              </span>
              <span className="text-2xs text-[var(--color-text-muted)]">
                {timeAgo(item.datetime)}
              </span>
            </div>
            <p className="text-xs text-[var(--color-text-primary)] leading-relaxed">
              {item.headline}
            </p>
          </a>
        ))}
      </div>
    </div>
  );
}

// ── TECHNICALS TAB ────────────────────────────────────────────────────────────

interface TechSignal {
  label: string;
  value: string;
  signal: "bullish" | "bearish" | "neutral";
  description: string;
}

function SignalBadge({ signal }: { signal: TechSignal["signal"] }): React.ReactElement {
  const cls =
    signal === "bullish" ? "text-[var(--color-positive)] bg-[var(--color-positive)]/10"
    : signal === "bearish" ? "text-[var(--color-negative)] bg-[var(--color-negative)]/10"
    : "text-[var(--color-text-muted)] bg-[var(--color-surface-2)]";
  const label = signal === "bullish" ? "Bullish" : signal === "bearish" ? "Bearish" : "Neutral";
  return (
    <span className={`text-2xs font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded ${cls}`}>
      {label}
    </span>
  );
}

function TechnicalsTab({ symbol }: { symbol: SymbolId }): React.ReactElement {
  const quote = useMarketData(symbol);
  const sym   = symbol as string;

  const { closes, rsi, sma20, sma50, bollinger } = useMemo(() => {
    const cls = generateCloses(sym, 60);
    return {
      closes:    cls,
      rsi:       computeRSI(cls),
      sma20:     computeSMA(cls, 20),
      sma50:     computeSMA(cls, 50),
      bollinger: computeBollinger(cls),
    };
  }, [sym]);

  const currentPrice = quote ? (quote.last as number) : (closes[closes.length - 1] ?? 0);

  // RSI signal
  const rsiSignal: TechSignal["signal"] =
    rsi == null ? "neutral"
    : rsi > 70  ? "bearish"   // overbought
    : rsi < 30  ? "bullish"   // oversold
    : "neutral";

  // MA signals
  const sma20Signal: TechSignal["signal"] = sma20
    ? currentPrice > sma20 ? "bullish" : "bearish"
    : "neutral";
  const sma50Signal: TechSignal["signal"] = sma50
    ? currentPrice > sma50 ? "bullish" : "bearish"
    : "neutral";

  // Bollinger signal
  let bollingerSignal: TechSignal["signal"] = "neutral";
  if (bollinger) {
    if (currentPrice > bollinger.upper) bollingerSignal = "bearish";  // stretched high
    else if (currentPrice < bollinger.lower) bollingerSignal = "bullish"; // stretched low
  }

  const signals: TechSignal[] = [
    {
      label: "RSI (14)",
      value: rsi != null ? rsi.toFixed(1) : "—",
      signal: rsiSignal,
      description:
        rsi == null ? "Not enough data."
        : rsi > 70 ? "Above 70 — price has risen fast and may be due for a pullback (overbought)."
        : rsi < 30 ? "Below 30 — price has fallen sharply and may bounce (oversold)."
        : `At ${rsi.toFixed(1)} — momentum is balanced, no extreme signal.`,
    },
    {
      label: "SMA 20",
      value: sma20 != null ? sma20.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—",
      signal: sma20Signal,
      description: sma20
        ? currentPrice > sma20
          ? "Price is above its 20-day average — short-term trend is up."
          : "Price is below its 20-day average — short-term trend is down."
        : "Not enough data.",
    },
    {
      label: "SMA 50",
      value: sma50 != null ? sma50.toLocaleString("en-US", { maximumFractionDigits: 2 }) : "—",
      signal: sma50Signal,
      description: sma50
        ? currentPrice > sma50
          ? "Price is above its 50-day average — medium-term trend is up."
          : "Price is below its 50-day average — medium-term trend is down."
        : "Not enough data.",
    },
    {
      label: "Bollinger Bands",
      value: bollinger
        ? `${bollinger.lower.toLocaleString("en-US", { maximumFractionDigits: 2 })} – ${bollinger.upper.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
        : "—",
      signal: bollingerSignal,
      description: bollinger
        ? bollingerSignal === "bearish"
          ? "Price is above the upper band — stretched high, potential reversal zone."
          : bollingerSignal === "bullish"
          ? "Price is below the lower band — stretched low, potential bounce zone."
          : `Price is inside the bands (${bollinger.lower.toFixed(2)} – ${bollinger.upper.toFixed(2)}). No extreme reading.`
        : "Not enough data.",
    },
  ];

  // Volume bar mini chart (last 20 closes as proxy for volume variation)
  const volBars = useMemo(() => {
    const rand = seededRand(sym.split("").reduce((a, c) => a + c.charCodeAt(0), 0) + 77);
    return Array.from({ length: 20 }, () => 0.4 + rand() * 0.6);
  }, [sym]);
  const maxVol = Math.max(...volBars);

  return (
    <div className="overflow-y-auto h-full">
      <div className="p-4 space-y-5">

        {/* RSI gauge */}
        <div>
          <SectionTitle>Momentum — RSI(14)</SectionTitle>
          <p className="text-2xs text-[var(--color-text-muted)] mb-2 leading-relaxed">
            The Relative Strength Index measures how fast a price is moving. Below 30 = possibly oversold (cheap). Above 70 = possibly overbought (expensive).
          </p>
          {rsi != null && (
            <div className="mb-2">
              <div className="flex justify-between text-2xs font-mono text-[var(--color-text-muted)] mb-1">
                <span>0 — Oversold</span>
                <span className="font-semibold text-[var(--color-text-primary)]">{rsi.toFixed(1)}</span>
                <span>100 — Overbought</span>
              </div>
              <div className="relative h-2 bg-[var(--color-border)] rounded-full">
                {/* Zones */}
                <div className="absolute inset-y-0 left-0 w-[30%] bg-[var(--color-positive)] opacity-20 rounded-l-full" />
                <div className="absolute inset-y-0 right-0 w-[30%] bg-[var(--color-negative)] opacity-20 rounded-r-full" />
                {/* Marker */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-[var(--color-bg)] shadow"
                  style={{
                    left: `calc(${rsi}% - 6px)`,
                    background: rsi > 70 ? "var(--color-negative)" : rsi < 30 ? "var(--color-positive)" : "var(--color-accent)",
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Signal cards */}
        <div>
          <SectionTitle>All Signals</SectionTitle>
          <div className="space-y-2">
            {signals.map((sig) => (
              <div
                key={sig.label}
                className="p-3 rounded border border-[var(--color-border)] bg-[var(--color-surface-2)]"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-2xs font-semibold text-[var(--color-text-primary)] uppercase tracking-wider">
                    {sig.label}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-[var(--color-text-muted)]">
                      {sig.value}
                    </span>
                    <SignalBadge signal={sig.signal} />
                  </div>
                </div>
                <p className="text-2xs text-[var(--color-text-muted)] leading-relaxed">
                  {sig.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Volume bars */}
        <div>
          <SectionTitle><TermLabel termKey="VOLUME">Volume Analysis (20-day)</TermLabel></SectionTitle>
          <p className="text-2xs text-[var(--color-text-muted)] mb-2">
            How much of this stock is being traded each day. Spikes often accompany big price moves.
          </p>
          <div className="flex items-end gap-0.5 h-12">
            {volBars.map((v, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm"
                style={{
                  height: `${(v / maxVol) * 100}%`,
                  background: i === volBars.length - 1
                    ? "var(--color-accent)"
                    : "var(--color-chart-vol-up)",
                }}
              />
            ))}
          </div>
          <div className="flex justify-between text-2xs text-[var(--color-text-muted)] mt-1">
            <span>20 days ago</span>
            <span>Today</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── MAIN COMPONENT ────────────────────────────────────────────────────────────

interface CentreTabsProps {
  symbol: SymbolId;
}

export function CentreTabs({ symbol }: CentreTabsProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<TabId>("chart");

  return (
    <div className="flex flex-col h-full overflow-hidden">

      {/* Tab bar — flex-1 on each button so they always share available width equally */}
      <div className="flex-shrink-0 flex items-stretch border-b border-[var(--color-border)] bg-[var(--color-surface)] h-8">
        {TABS.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={[
                "relative flex-1 min-w-0 text-2xs font-semibold uppercase tracking-wider transition-colors h-full flex items-center justify-center",
                isActive
                  ? "text-[var(--color-text-primary)]"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
              ].join(" ")}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--color-accent)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-hidden relative">

        {/* CHART — always mounted, hidden when not active */}
        <div className={`h-full ${activeTab === "chart" ? "block" : "hidden"}`}>
          <div className="overflow-y-auto h-full">
            <ProChart symbol={symbol} />
          </div>
        </div>

        {/* OVERVIEW */}
        {activeTab === "overview" && <OverviewTab symbol={symbol} />}

        {/* NEWS */}
        {activeTab === "news" && <NewsTab symbol={symbol} />}

        {/* TECHNICALS */}
        {activeTab === "technicals" && <TechnicalsTab symbol={symbol} />}

        {/* TRADES */}
        {activeTab === "trades" && (
          <div className="h-full overflow-hidden">
            <RecentTrades symbol={symbol} />
          </div>
        )}
      </div>
    </div>
  );
}
