"use client";

import React, { useEffect, useState } from "react";
import type { SymbolId } from "@trading/types";
import { useFundamentals } from "@/hooks/useFundamentals";
import { TermLabel } from "./TermTooltip";
import type {
  FundData,
  FundEarning,
  FundRevPeriod,
} from "@/hooks/useFundamentals";

// ─── Config ───────────────────────────────────────────────────────────────────

type Tab = "overview" | "financials" | "earnings" | "news";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview",   label: "Overview"   },
  { id: "financials", label: "Financials" },
  { id: "earnings",   label: "Earnings"   },
  { id: "news",       label: "News"       },
];

const NON_STOCK = new Set([
  "BTC-USD", "ETH-USD", "GBP-USD", "EUR-USD",
  "NIKKEI",  "DAX",     "FTSE",    "CAC",    "HSI",
]);

// ─── Number formatters ────────────────────────────────────────────────────────

function fmtM(n: number | null | undefined): string {
  if (n == null || isNaN(n)) return "—";
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}T`;
  if (abs >= 1_000)     return `${sign}$${(abs / 1_000).toFixed(1)}B`;
  return `${sign}$${abs.toFixed(0)}M`;
}

function fmtNum(n: number | null | undefined, d = 2): string {
  if (n == null || isNaN(n)) return "—";
  return n.toFixed(d);
}

function fmtPct(n: number | null | undefined, d = 2): string {
  if (n == null || isNaN(n)) return "—";
  return `${n >= 0 ? "+" : ""}${n.toFixed(d)}%`;
}

function fmtVol(n: number | null | undefined): string {
  if (n == null) return "—";
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000)     return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)         return `${(n / 1_000).toFixed(0)}K`;
  return String(Math.round(n));
}

function fmtDate(s: string | null): string {
  if (!s) return "—";
  try {
    return new Date(s).toLocaleDateString("en-US", {
      month: "long", day: "numeric", year: "numeric",
    });
  } catch {
    return s;
  }
}

function daysUntil(s: string | null): number | null {
  if (!s) return null;
  try {
    return Math.ceil((new Date(s).getTime() - Date.now()) / 86_400_000);
  } catch {
    return null;
  }
}

function timeAgo(ts: number): string {
  if (!ts) return "";
  const d = Math.floor((Date.now() - ts * 1000) / 1000);
  if (d < 60)    return `${d}s ago`;
  if (d < 3600)  return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return `${Math.floor(d / 86400)}d ago`;
}

// ─── Shared primitives ────────────────────────────────────────────────────────

function Skeleton({ w = "w-full", h = "h-4" }: { w?: string; h?: string }) {
  return <div className={`${w} ${h} rounded bg-[var(--color-surface-3)] animate-pulse`} />;
}

function SectionHead({ children }: { children: React.ReactNode }) {
  return (
    <div className="px-5 py-2 bg-[var(--color-surface-2)] border-y border-[var(--color-border)]">
      <span className="text-2xs font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
        {children}
      </span>
    </div>
  );
}

function Stat({
  label,
  value,
  cls = "",
  tooltip,
}: {
  label:    string;
  value:    React.ReactNode;
  cls?:     string;
  tooltip?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-2xs uppercase tracking-wider text-[var(--color-text-muted)]">
        {tooltip ? <TermLabel termKey={tooltip}>{label}</TermLabel> : label}
      </span>
      <span className={`text-xs font-mono text-[var(--color-text-primary)] ${cls}`}>
        {value}
      </span>
    </div>
  );
}

// ─── SVG bar chart ────────────────────────────────────────────────────────────

function BarChart({
  data,
  color = "var(--color-accent)",
  fmtVal,
}: {
  data:   { label: string; value: number }[];
  color?: string;
  fmtVal: (v: number) => string;
}) {
  if (!data.length) return null;
  const maxAbs = Math.max(...data.map((d) => Math.abs(d.value)), 1);
  const CHART_H = 88;
  const LABEL_H = 20;
  const VAL_H   = 14;
  const BAR_W   = 36;
  const GAP     = 20;
  const totalW  = data.length * (BAR_W + GAP) - GAP;
  const totalH  = CHART_H + LABEL_H + VAL_H + 6;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      className="w-full overflow-visible"
      style={{ height: totalH }}
      preserveAspectRatio="xMidYMid meet"
    >
      {data.map((d, i) => {
        const barH   = (Math.abs(d.value) / maxAbs) * CHART_H;
        const x      = i * (BAR_W + GAP);
        const y      = CHART_H - barH;
        const fill   = d.value < 0 ? "var(--color-negative)" : color;

        return (
          <g key={i}>
            <rect x={x} y={y} width={BAR_W} height={barH} fill={fill} opacity={0.88} rx={2} />
            <text
              x={x + BAR_W / 2}
              y={y - 4}
              textAnchor="middle"
              fontSize={8.5}
              fill="var(--color-text-secondary)"
              fontFamily="JetBrains Mono, monospace"
            >
              {fmtVal(d.value)}
            </text>
            <text
              x={x + BAR_W / 2}
              y={CHART_H + LABEL_H}
              textAnchor="middle"
              fontSize={8}
              fill="var(--color-text-muted)"
              fontFamily="JetBrains Mono, monospace"
            >
              {d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

// ─── Donut chart (ownership) ──────────────────────────────────────────────────

function Donut({ institutional }: { institutional: number }) {
  const R  = 34;
  const SW = 10;
  const C  = 2 * Math.PI * R;
  const pct = Math.min(Math.max(institutional, 0), 100) / 100;

  return (
    <svg width={88} height={88} viewBox="0 0 88 88" className="flex-shrink-0">
      {/* track */}
      <circle cx={44} cy={44} r={R} fill="none"
        stroke="var(--color-surface-3)" strokeWidth={SW} />
      {/* institutional segment */}
      <circle cx={44} cy={44} r={R} fill="none"
        stroke="var(--color-accent)" strokeWidth={SW}
        strokeDasharray={`${pct * C} ${C}`}
        strokeDashoffset={C * 0.25}
        strokeLinecap="butt"
        style={{ transition: "stroke-dasharray 600ms ease" }}
      />
      <text x={44} y={41} textAnchor="middle" fontSize={13} fontWeight="600"
        fill="var(--color-text-primary)" fontFamily="JetBrains Mono, monospace">
        {institutional.toFixed(0)}%
      </text>
      <text x={44} y={53} textAnchor="middle" fontSize={8}
        fill="var(--color-text-muted)" fontFamily="JetBrains Mono, monospace">
        INST
      </text>
    </svg>
  );
}

// ─── Close icon ───────────────────────────────────────────────────────────────

function CloseIcon() {
  return (
    <svg viewBox="0 0 14 14" width={11} height={11} fill="none"
      stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
      <line x1={1} y1={1} x2={13} y2={13} />
      <line x1={13} y1={1} x2={1}  y2={13} />
    </svg>
  );
}

// ─── Overview tab ─────────────────────────────────────────────────────────────

function OverviewTab({ data, loading }: { data: FundData | null; loading: boolean }) {
  if (!data) {
    return (
      <div className="p-5 space-y-3">
        <Skeleton h="h-10" w="w-3/4" />
        <Skeleton h="h-3" />
        <Skeleton h="h-3" w="w-5/6" />
        <Skeleton h="h-3" w="w-4/6" />
        <div className="grid grid-cols-3 gap-3 pt-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h="h-10" />)}
        </div>
      </div>
    );
  }

  const { profile, metrics, ownership } = data;
  const { freeFloat, institutional, topHolders } = ownership;
  const insider = Math.max(0, 100 - freeFloat);
  const retail  = Math.max(0, freeFloat - institutional);

  // Derive founded year
  const foundedYear = profile.founded.length === 4
    ? profile.founded
    : profile.founded.includes("-")
      ? new Date(profile.founded).getFullYear().toString()
      : profile.founded;

  const foundedLabel = profile.founded.length > 4 ? "IPO Date" : "Founded";

  return (
    <div>
      {/* Company identity */}
      <div className="px-5 pt-5 pb-4 flex items-start gap-3.5">
        {profile.logo ? (
          <img
            src={profile.logo}
            alt={profile.name}
            className="w-10 h-10 rounded object-contain bg-white p-0.5 flex-shrink-0 border border-[var(--color-border)]"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
        ) : (
          <div className="w-10 h-10 rounded bg-[var(--color-surface-3)] flex-shrink-0 border border-[var(--color-border)] flex items-center justify-center">
            <span className="text-2xs font-mono text-[var(--color-text-muted)]">{(profile.name[0] ?? "").toUpperCase()}</span>
          </div>
        )}
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-[var(--color-text-primary)] leading-tight">
            {profile.name}
          </h3>
          <p className="text-2xs text-[var(--color-text-muted)] mt-0.5">
            {profile.exchange} · {profile.sector}
            {profile.industry && profile.industry !== profile.sector ? ` · ${profile.industry}` : ""}
          </p>
          {profile.weburl && (
            <a
              href={`https://${profile.weburl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-2xs text-[var(--color-accent)] hover:underline mt-0.5 inline-block"
            >
              {profile.weburl}
            </a>
          )}
        </div>
        {loading && (
          <span className="text-2xs text-[var(--color-text-muted)] ml-auto flex-shrink-0 tracking-wider">
            Refreshing…
          </span>
        )}
      </div>

      {/* About */}
      {profile.description && (
        <div className="px-5 pb-4">
          <p className="text-2xs text-[var(--color-text-secondary)] leading-relaxed" style={{ display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {profile.description}
          </p>
        </div>
      )}

      {/* Company facts */}
      <SectionHead>Company Facts</SectionHead>
      <div className="px-5 py-4 grid grid-cols-3 gap-x-4 gap-y-4">
        {profile.ceo && profile.ceo !== "—" && (
          <Stat label="CEO" value={profile.ceo} />
        )}
        {foundedYear && foundedYear !== "—" && (
          <Stat label={foundedLabel} value={foundedYear} />
        )}
        {profile.employees > 0 && (
          <Stat label="Employees" value={profile.employees.toLocaleString()} />
        )}
        <Stat label="Country"  value={profile.country  || "—"} />
        <Stat label="Currency" value={profile.currency || "—"} />
        {profile.shareOutstanding > 0 && (
          <Stat label="Shares Out." value={fmtVol(profile.shareOutstanding * 1_000_000)} tooltip="SHARES_OUT" />
        )}
      </div>

      {/* Key metrics */}
      <SectionHead>Key Metrics</SectionHead>
      <div className="px-5 py-4 grid grid-cols-3 gap-x-4 gap-y-4">
        <Stat label="Market Cap"      value={fmtM(profile.marketCap)}                                                          tooltip="MARKET_CAP"       />
        <Stat label="Enterprise Val." value={fmtM(metrics.enterpriseValue)}                                                    tooltip="ENTERPRISE_VALUE"  />
        <Stat label="P/E (TTM)"       value={fmtNum(metrics.pe)}                                                               tooltip="PE_RATIO"          />
        <Stat label="EPS (TTM)"       value={metrics.eps != null ? `$${metrics.eps.toFixed(2)}` : "—"}                        tooltip="EPS"               />
        <Stat label="Dividend Yield"  value={metrics.dividendYield != null ? `${metrics.dividendYield.toFixed(2)}%` : "—"}    tooltip="DIVIDEND_YIELD"    />
        <Stat label="Beta"            value={fmtNum(metrics.beta)}                                                             tooltip="BETA"              />
        <Stat label="Avg Vol (30D)"   value={fmtVol(metrics.avgVol30D)}                                                       tooltip="AVG_VOL"           />
        <Stat label="Net Margin"      value={metrics.netMargin != null ? `${metrics.netMargin.toFixed(1)}%` : "—"}            tooltip="NET_MARGIN"        />
        <Stat label="Revenue TTM"     value={fmtM(metrics.revenueTTM)}                                                        tooltip="REVENUE_TTM"       />
      </div>

      {/* 52-week range */}
      {metrics.week52High != null && metrics.week52Low != null && (
        <div className="px-5 pb-5">
          <span className="text-2xs uppercase tracking-wider text-[var(--color-text-muted)] block mb-2.5">
            <TermLabel termKey="WEEK_52">52-Week Range</TermLabel>
          </span>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[var(--color-text-muted)] w-20 shrink-0 text-left tabular-nums">
              {fmtNum(metrics.week52Low)}
            </span>
            <div className="relative flex-1 h-1 bg-[var(--color-border)] rounded-full overflow-hidden">
              <div className="absolute inset-y-0 left-0 right-0 bg-gradient-to-r from-[var(--color-negative)] via-[var(--color-accent)] to-[var(--color-positive)] rounded-full opacity-40" />
            </div>
            <span className="text-xs font-mono text-[var(--color-text-muted)] w-20 shrink-0 text-right tabular-nums">
              {fmtNum(metrics.week52High)}
            </span>
          </div>
        </div>
      )}

      {/* Ownership */}
      <SectionHead>Ownership</SectionHead>
      <div className="px-5 py-4">
        <div className="flex items-center gap-6">
          <Donut institutional={institutional} />

          <div className="flex flex-col gap-2.5 flex-1 min-w-0">
            {[
              { color: "var(--color-accent)",    label: "Institutional", value: `${institutional.toFixed(1)}%` },
              { color: "var(--color-positive)",  label: "Retail / Other", value: `${retail.toFixed(1)}%` },
              { color: "var(--color-surface-3)", label: "Insider", value: `${insider.toFixed(1)}%`, bordered: true },
            ].map(({ color, label, value, bordered }) => (
              <div key={label} className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ background: color, border: bordered ? "1px solid var(--color-border)" : undefined }}
                />
                <span className="text-2xs text-[var(--color-text-secondary)] flex-1">{label}</span>
                <span className="text-2xs font-mono text-[var(--color-text-primary)] tabular-nums">{value}</span>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--color-border)] mt-0.5">
              <span className="text-2xs text-[var(--color-text-muted)] flex-1"><TermLabel termKey="FREE_FLOAT">Free Float</TermLabel></span>
              <span className="text-2xs font-mono text-[var(--color-text-muted)] tabular-nums">{freeFloat.toFixed(1)}%</span>
            </div>
          </div>
        </div>

        {/* Top holders */}
        {topHolders.length > 0 && (
          <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
            <p className="text-2xs uppercase tracking-wider text-[var(--color-text-muted)] mb-2.5">
              Top Institutional Holders
            </p>
            <div className="space-y-2">
              {topHolders.slice(0, 5).map((h, i) => (
                <div key={i} className="flex items-center justify-between gap-3">
                  <span className="text-2xs text-[var(--color-text-secondary)] truncate flex-1">
                    {h.name}
                  </span>
                  <span className="text-2xs font-mono tabular-nums text-[var(--color-text-primary)] flex-shrink-0">
                    {h.share.toFixed(2)}%
                  </span>
                  <span className={[
                    "text-2xs font-mono tabular-nums w-14 text-right flex-shrink-0",
                    h.change >= 0 ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]",
                  ].join(" ")}>
                    {h.change >= 0 ? "+" : ""}{h.change.toFixed(2)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Financials tab ───────────────────────────────────────────────────────────

function FinancialsTab({ data }: { data: FundData | null }) {
  const [view, setView] = useState<"revenue" | "income">("revenue");

  if (!data) {
    return (
      <div className="p-5 space-y-3">
        <Skeleton h="h-7" w="w-40" />
        <Skeleton h="h-32" />
        <div className="grid grid-cols-2 gap-3 pt-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} h="h-10" />)}
        </div>
      </div>
    );
  }

  const { metrics, financials } = data;
  const showCharts = financials.length > 0;

  const revData  = financials.map((f: FundRevPeriod) => ({ label: f.label, value: f.revenue }));
  const incData  = financials.map((f: FundRevPeriod) => ({ label: f.label, value: f.netIncome }));

  return (
    <div>
      {showCharts && (
        <>
          <SectionHead>Revenue &amp; Net Income</SectionHead>
          <div className="px-5 pt-4 pb-5">
            {/* Toggle */}
            <div className="flex gap-1 mb-5">
              {(["revenue", "income"] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={[
                    "px-2.5 py-1 text-2xs font-mono rounded transition-colors duration-100",
                    view === v
                      ? "bg-[var(--color-accent)] text-white"
                      : "text-[var(--color-text-muted)] hover:bg-[var(--color-surface-3)]",
                  ].join(" ")}
                >
                  {v === "revenue" ? "Revenue" : "Net Income"}
                </button>
              ))}
            </div>

            {view === "revenue" ? (
              <BarChart
                data={revData}
                color="var(--color-accent)"
                fmtVal={(v) => `$${(v / 1_000).toFixed(0)}B`}
              />
            ) : (
              <BarChart
                data={incData}
                color="var(--color-positive)"
                fmtVal={(v) => `$${(v / 1_000).toFixed(1)}B`}
              />
            )}
          </div>
        </>
      )}

      <SectionHead>Key Figures</SectionHead>
      <div className="px-5 py-4 grid grid-cols-2 gap-x-4 gap-y-4">
        <Stat label="Revenue TTM"      value={fmtM(metrics.revenueTTM)}                                                       tooltip="REVENUE_TTM"      />
        <Stat label="Enterprise Value" value={fmtM(metrics.enterpriseValue)}                                                   tooltip="ENTERPRISE_VALUE"  />
        <Stat
          label="Net Margin"
          value={metrics.netMargin != null ? `${metrics.netMargin.toFixed(1)}%` : "—"}
          cls={metrics.netMargin != null
            ? (metrics.netMargin >= 0 ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]")
            : ""}
          tooltip="NET_MARGIN"
        />
        <Stat
          label="Gross Margin"
          value={metrics.grossMargin != null ? `${metrics.grossMargin.toFixed(1)}%` : "—"}
          tooltip="GROSS_MARGIN"
        />
        <Stat label="Debt / Equity"    value={fmtNum(metrics.debtEquity)}                                                     tooltip="DEBT_EQUITY"      />
        <Stat label="Cash & Equiv."    value={fmtM(metrics.cash)}                                                             tooltip="CASH"             />
        <Stat
          label="Revenue Growth YoY"
          value={fmtPct(metrics.revenueGrowthYoy)}
          cls={metrics.revenueGrowthYoy != null
            ? (metrics.revenueGrowthYoy >= 0 ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]")
            : ""}
          tooltip="REVENUE_GROWTH"
        />
        <Stat label="EPS TTM"          value={metrics.eps != null ? `$${metrics.eps.toFixed(2)}` : "—"}                      tooltip="EPS"              />
      </div>
    </div>
  );
}

// ─── Earnings tab ─────────────────────────────────────────────────────────────

function EarningsTab({ data }: { data: FundData | null }) {
  if (!data) {
    return (
      <div className="p-5 space-y-3">
        <Skeleton h="h-14" />
        <Skeleton h="h-8" />
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} h="h-10" />)}
      </div>
    );
  }

  const { earnings, nextEarningsDate } = data;
  const days = daysUntil(nextEarningsDate);

  return (
    <div>
      {/* Next earnings */}
      <div className="px-5 py-4 border-b border-[var(--color-border)]">
        <p className="text-2xs uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
          <TermLabel termKey="EARNINGS_DATE">Next Earnings Date</TermLabel>
        </p>
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono text-[var(--color-text-primary)]">
            {fmtDate(nextEarningsDate)}
          </span>
          {days != null && (
            <span className={[
              "text-2xs font-mono px-2 py-0.5 rounded",
              days > 0
                ? "bg-[var(--color-accent-subtle)] text-[var(--color-accent)]"
                : "text-[var(--color-text-muted)]",
            ].join(" ")}>
              {days > 0 ? `in ${days} days` : days === 0 ? "Today" : "Past"}
            </span>
          )}
        </div>
      </div>

      {/* EPS history */}
      <SectionHead>EPS — Last 4 Quarters</SectionHead>

      {/* Header row */}
      <div className="grid grid-cols-[1fr_72px_72px_72px_60px] gap-2 px-5 py-2
        border-b border-[var(--color-border)]
        text-2xs uppercase tracking-wider text-[var(--color-text-muted)]">
        <span>Period</span>
        <span className="text-right"><TermLabel termKey="EPS_ESTIMATE">Est.</TermLabel></span>
        <span className="text-right"><TermLabel termKey="EPS_ACTUAL">Actual</TermLabel></span>
        <span className="text-right"><TermLabel termKey="REVENUE_SURPRISE">Surprise</TermLabel></span>
        <span className="text-right"><TermLabel termKey="RESULT_COL">Result</TermLabel></span>
      </div>

      {earnings.length === 0 ? (
        <p className="px-5 py-5 text-xs text-[var(--color-text-muted)]">
          No earnings data available.
        </p>
      ) : (
        <div className="divide-y divide-[var(--color-border)]">
          {earnings.slice(0, 4).map((e: FundEarning, i: number) => {
            const beat = e.actual != null && e.estimate != null && e.actual > e.estimate;
            const miss = e.actual != null && e.estimate != null && e.actual < e.estimate;

            return (
              <div
                key={i}
                className="grid grid-cols-[1fr_72px_72px_72px_60px] gap-2 px-5 py-2.5
                  items-center hover:bg-[var(--color-surface-2)] transition-colors duration-75"
              >
                <span className="text-xs font-mono text-[var(--color-text-primary)]">{e.period}</span>
                <span className="text-xs font-mono text-right tabular-nums text-[var(--color-text-muted)]">
                  {e.estimate != null ? `$${e.estimate.toFixed(2)}` : "—"}
                </span>
                <span className="text-xs font-mono text-right tabular-nums text-[var(--color-text-primary)]">
                  {e.actual != null ? `$${e.actual.toFixed(2)}` : "—"}
                </span>
                <span className={[
                  "text-xs font-mono text-right tabular-nums",
                  beat ? "text-[var(--color-positive)]"
                  : miss ? "text-[var(--color-negative)]"
                  : "text-[var(--color-text-muted)]",
                ].join(" ")}>
                  {e.surprisePct != null
                    ? `${e.surprisePct >= 0 ? "+" : ""}${e.surprisePct.toFixed(1)}%`
                    : "—"}
                </span>
                <span className={[
                  "text-2xs font-mono text-right px-1 py-0.5 rounded text-center",
                  beat ? "bg-[var(--color-positive-muted)] text-[var(--color-positive)]"
                  : miss ? "bg-[var(--color-negative-muted)] text-[var(--color-negative)]"
                  : "text-[var(--color-text-muted)]",
                ].join(" ")}>
                  {beat ? "Beat" : miss ? "Miss" : "—"}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Revenue surprise */}
      {earnings.some((e: FundEarning) => e.revenueActual != null) && (
        <>
          <SectionHead>Revenue — Last 4 Quarters</SectionHead>
          <div className="divide-y divide-[var(--color-border)]">
            {earnings.slice(0, 4).map((e: FundEarning, i: number) => {
              const revSurprise =
                e.revenueActual != null && e.revenueEstimate != null
                  ? ((e.revenueActual - e.revenueEstimate) / e.revenueEstimate) * 100
                  : null;
              const beat = revSurprise != null && revSurprise >= 0;

              return (
                <div
                  key={i}
                  className="px-5 py-2.5 flex items-center justify-between
                    hover:bg-[var(--color-surface-2)] transition-colors duration-75"
                >
                  <span className="text-xs font-mono text-[var(--color-text-primary)]">{e.period}</span>
                  <div className="flex items-center gap-4 flex-shrink-0">
                    <span className="text-2xs font-mono text-[var(--color-text-muted)] tabular-nums">
                      Est: {e.revenueEstimate != null
                        ? `$${(e.revenueEstimate / 1_000).toFixed(1)}B`
                        : "—"}
                    </span>
                    <span className="text-2xs font-mono text-[var(--color-text-primary)] tabular-nums">
                      Act: {e.revenueActual != null
                        ? `$${(e.revenueActual / 1_000).toFixed(1)}B`
                        : "—"}
                    </span>
                    {revSurprise != null && (
                      <span className={`text-2xs font-mono tabular-nums ${beat ? "text-[var(--color-positive)]" : "text-[var(--color-negative)]"}`}>
                        {beat ? "+" : ""}{revSurprise.toFixed(1)}%
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ─── News tab ─────────────────────────────────────────────────────────────────

function NewsTab({
  data,
  symbol,
  loading,
}: {
  data: FundData | null;
  symbol: SymbolId;
  loading: boolean;
}) {
  if (!data) {
    return (
      <div className="p-5 space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton h="h-3" w="w-20" />
            <Skeleton h="h-4" />
            <Skeleton h="h-4" w="w-4/5" />
          </div>
        ))}
      </div>
    );
  }

  const { news } = data;

  if (!news.length) {
    return (
      <div className="px-5 py-10 text-center">
        <p className="text-sm text-[var(--color-text-muted)]">
          No recent news for {symbol}.
        </p>
        {loading && (
          <p className="text-2xs text-[var(--color-text-muted)] mt-1.5 tracking-wider">
            Fetching from Finnhub…
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="divide-y divide-[var(--color-border)]">
      {news.slice(0, 10).map((item) => (
        <a
          key={item.id}
          href={item.url || "#"}
          target="_blank"
          rel="noopener noreferrer"
          className="block px-5 py-3.5 hover:bg-[var(--color-surface-2)] transition-colors duration-75 group"
        >
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--color-accent)]">
              {item.source}
            </span>
            {item.datetime > 0 && (
              <span className="text-2xs text-[var(--color-text-muted)]">
                {timeAgo(item.datetime)}
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--color-text-primary)] group-hover:text-[var(--color-accent)]
            transition-colors duration-75 leading-snug">
            {item.headline}
          </p>
        </a>
      ))}
    </div>
  );
}

// ─── Main panel ───────────────────────────────────────────────────────────────

export interface FundamentalsPanelProps {
  symbol:  SymbolId;
  isOpen:  boolean;
  onClose: () => void;
}

export function FundamentalsPanel({
  symbol,
  isOpen,
  onClose,
}: FundamentalsPanelProps): React.ReactElement {
  const [activeTab, setActiveTab] = useState<Tab>("overview");
  const { data, loading }         = useFundamentals(symbol, isOpen);
  const isStock = !NON_STOCK.has(symbol as string);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    function onKey(e: KeyboardEvent) { if (e.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Reset to overview when symbol changes
  useEffect(() => { setActiveTab("overview"); }, [symbol]);

  return (
    <>
      {/* ── Backdrop ─────────────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{ pointerEvents: isOpen ? "auto" : "none" }}
        className={[
          "fixed inset-0 z-40 bg-black/50 transition-opacity duration-300",
          isOpen ? "opacity-100" : "opacity-0",
        ].join(" ")}
      />

      {/* ── Drawer ───────────────────────────────────────────────────── */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${symbol} fundamentals`}
        style={{ pointerEvents: isOpen ? "auto" : "none" }}
        className={[
          "fixed top-0 right-0 bottom-0 z-50",
          "w-[680px] max-w-[100vw]",
          "flex flex-col",
          "bg-[var(--color-surface)] border-l border-[var(--color-border)]",
          "shadow-2xl",
          "transition-transform duration-300 ease-out",
          isOpen ? "translate-x-0" : "translate-x-full",
        ].join(" ")}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border)] flex-shrink-0 bg-[var(--color-surface-2)]">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="text-sm font-mono font-semibold text-[var(--color-text-primary)] tracking-widest uppercase">
                {symbol}
              </span>
              {!loading && data?.profile?.name && (
                <span className="text-2xs text-[var(--color-text-muted)] truncate">
                  {data.profile.name}
                </span>
              )}
              {loading && (
                <span className="text-2xs text-[var(--color-text-muted)] tracking-wider">
                  Refreshing…
                </span>
              )}
            </div>
            {!loading && data?.profile && (
              <p className="text-2xs text-[var(--color-text-muted)] mt-0.5">
                {data.profile.exchange}
                {data.profile.sector && data.profile.sector !== "—"
                  ? ` · ${data.profile.sector}`
                  : ""}
              </p>
            )}
          </div>

          <button
            onClick={onClose}
            aria-label="Close"
            className="flex items-center justify-center w-7 h-7 rounded ml-4 flex-shrink-0
              text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]
              hover:bg-[var(--color-surface-3)] transition-colors duration-100"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[var(--color-border)] flex-shrink-0 bg-[var(--color-surface)]">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={[
                "px-5 py-2.5 text-2xs font-mono uppercase tracking-widest transition-colors duration-100",
                "border-b-2 -mb-px",
                activeTab === tab.id
                  ? "border-[var(--color-accent)] text-[var(--color-text-primary)]"
                  : "border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]",
              ].join(" ")}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {!isStock ? (
            <div className="px-5 py-12 text-center">
              <p className="text-sm text-[var(--color-text-secondary)]">
                Fundamentals not available for this instrument.
              </p>
              <p className="text-2xs text-[var(--color-text-muted)] mt-2">
                Supports US equities and ETFs.
              </p>
            </div>
          ) : activeTab === "overview" ? (
            <OverviewTab data={data} loading={loading} />
          ) : activeTab === "financials" ? (
            <FinancialsTab data={data} />
          ) : activeTab === "earnings" ? (
            <EarningsTab data={data} />
          ) : (
            <NewsTab data={data} symbol={symbol} loading={loading} />
          )}
        </div>
      </div>
    </>
  );
}
