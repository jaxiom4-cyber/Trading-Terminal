"use client";

import React, { useState } from "react";
import { useMarketNews, type NewsItem } from "@/hooks/useMarketNews";

// ── Region helpers ────────────────────────────────────────────────────────
type Region = "All" | "US" | "Europe" | "Asia";

const EU_SOURCES   = new Set(["FT", "FINANCIAL TIMES", "BBC", "GUARDIAN", "TELEGRAPH", "CITYAM", "SKY NEWS", "ECB", "REUTERS"]);
const ASIA_SOURCES = new Set(["SCMP", "XINHUA", "CAIXIN", "GLOBAL TIMES", "PBOC", "NHK", "NIKKEI"]);

function regionOf(source: string): Exclude<Region, "All"> {
  const s = source.toUpperCase();
  if (ASIA_SOURCES.has(s)) return "Asia";
  if (EU_SOURCES.has(s))   return "Europe";
  return "US";
}

const REGION_STYLE: Record<Exclude<Region, "All">, { text: string; bg: string; border: string; bar: string }> = {
  US:     { text: "#a3a3c2", bg: "rgba(163,163,194,0.08)", border: "rgba(163,163,194,0.18)", bar: "#a3a3c2" },
  Europe: { text: "#60a5fa", bg: "rgba(96,165,250,0.08)",  border: "rgba(96,165,250,0.18)",  bar: "#60a5fa" },
  Asia:   { text: "#f87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.18)", bar: "#f87171" },
};

function timeAgo(ts: number): string {
  if (!ts) return "Today";
  const diff = Math.floor(Date.now() / 1000 - ts);
  if (diff < 60)    return `${diff}s ago`;
  if (diff < 3600)  return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

// ── Featured card (large, top) ────────────────────────────────────────────
function FeaturedCard({ item, expanded, onToggle }: {
  item: NewsItem; expanded: boolean; onToggle: () => void;
}) {
  const region = regionOf(item.source);
  const style  = REGION_STYLE[region];
  const [imgFailed, setImgFailed] = React.useState(false);
  const showImage = item.image && !imgFailed;

  return (
    <div
      onClick={onToggle}
      className="col-span-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer hover:bg-[var(--color-surface-2)] transition-colors duration-150 overflow-hidden"
      style={{ borderLeft: `3px solid ${style.bar}` }}
    >
      {/* Hero image — only if URL exists and loads successfully */}
      {showImage && (
        <div className="relative w-full h-52 overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.image}
            alt={item.headline}
            className="w-full h-full object-cover"
            onError={() => setImgFailed(true)}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111118] via-[rgba(17,17,24,0.3)] to-transparent" />
        </div>
      )}
      <div className="p-5">
        {/* Meta row */}
        <div className="flex items-center gap-3 mb-3">
          <span
            className="text-2xs font-bold font-mono px-2 py-0.5 rounded"
            style={{ color: style.text, background: style.bg, border: `1px solid ${style.border}` }}
          >
            {region}
          </span>
          <span className="text-xs font-bold font-mono" style={{ color: style.text }}>
            {item.source.toUpperCase()}
          </span>
          <span className="text-2xs font-mono text-[var(--color-text-muted)]">{timeAgo(item.datetime)}</span>
        </div>

        {/* Headline */}
        <h2 className="text-xl font-mono font-bold text-[var(--color-text-primary)] leading-snug mb-3">
          {item.headline}
        </h2>

        {/* Summary — always visible for featured */}
        {item.summary && (
          <p className="text-sm font-mono text-[var(--color-text-secondary)] leading-relaxed">
            {expanded ? item.summary : `${item.summary.slice(0, 220)}…`}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center gap-3 mt-4 pt-3 border-t border-[var(--color-border)]">
          <span className="text-2xs font-mono" style={{ color: style.text }}>
            {expanded ? "▲ Show less" : "▼ Read full summary"}
          </span>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto text-2xs font-mono text-[var(--color-text-muted)] hover:text-[var(--color-accent)] transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              Full article →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Standard card ─────────────────────────────────────────────────────────
function NewsCard({ item, expanded, onToggle }: {
  item: NewsItem; expanded: boolean; onToggle: () => void;
}) {
  const region = regionOf(item.source);
  const style  = REGION_STYLE[region];

  return (
    <div
      onClick={onToggle}
      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] cursor-pointer hover:bg-[var(--color-surface-2)] transition-colors duration-150 overflow-hidden flex flex-col"
      style={{ borderLeft: `3px solid ${style.bar}` }}
    >
      <div className="p-4 flex flex-col flex-1">
        {/* Meta */}
        <div className="flex items-center gap-2 mb-2">
          <span
            className="text-2xs font-bold font-mono px-1.5 py-0.5 rounded"
            style={{ color: style.text, background: style.bg, border: `1px solid ${style.border}` }}
          >
            {region}
          </span>
          <span className="text-2xs font-bold font-mono" style={{ color: style.text }}>
            {item.source.toUpperCase()}
          </span>
          <span className="ml-auto text-2xs font-mono text-[var(--color-text-muted)] flex-shrink-0">
            {timeAgo(item.datetime)}
          </span>
        </div>

        {/* Headline */}
        <h3 className="text-sm font-mono font-bold text-[var(--color-text-primary)] leading-snug flex-1">
          {item.headline}
        </h3>

        {/* Expanded summary */}
        {expanded && item.summary && (
          <p className="text-xs font-mono text-[var(--color-text-secondary)] leading-relaxed mt-3 pt-3 border-t border-[var(--color-border)]">
            {item.summary}
          </p>
        )}

        {/* Footer */}
        <div className="flex items-center mt-3 pt-2 border-t border-[var(--color-border)]">
          <span className="text-2xs font-mono" style={{ color: style.text }}>
            {expanded ? "▲ Collapse" : "▼ More"}
          </span>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto text-2xs font-mono text-[var(--color-text-muted)] hover:text-[var(--color-accent)] transition-colors"
              onClick={(e) => e.stopPropagation()}
            >
              →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────
const FILTERS: Region[] = ["All", "US", "Europe", "Asia"];

export function NewsPage(): React.ReactElement {
  const items = useMarketNews();
  const [filter,   setFilter]   = useState<Region>("All");
  const [expanded, setExpanded] = useState<number | null>(null);

  const filtered = filter === "All"
    ? items
    : items.filter((item) => regionOf(item.source) === filter);

  const [featured, ...rest] = filtered;

  function toggle(id: number) {
    setExpanded((prev) => (prev === id ? null : id));
  }

  return (
    <div className="h-full flex flex-col bg-[var(--color-bg)] overflow-hidden">

      {/* Header */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-[var(--color-border)] flex-shrink-0">
        <div className="flex items-center gap-3">
          <span className="block w-2 h-2 rounded-full bg-[var(--color-accent)] animate-pulse" />
          <h1 className="text-sm font-bold font-mono uppercase tracking-widest text-[var(--color-text-primary)]">
            Live Market News
          </h1>
          <span className="text-2xs font-mono text-[var(--color-text-muted)]">
            {filtered.length} stories
          </span>
        </div>

        {/* Filter tabs */}
        <div className="flex items-center gap-1">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={[
                "px-3 py-1 text-2xs font-bold font-mono uppercase tracking-wider rounded transition-colors duration-100",
                filter === f
                  ? "bg-[var(--color-accent)] text-white"
                  : "text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-2)]",
              ].join(" ")}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-6">
        {filtered.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <span className="text-sm font-mono text-[var(--color-text-muted)]">No stories for this region</span>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-4 auto-rows-min">
            {featured && (
              <FeaturedCard
                item={featured}
                expanded={expanded === featured.id}
                onToggle={() => toggle(featured.id)}
              />
            )}
            {rest.map((item) => (
              <NewsCard
                key={item.id}
                item={item}
                expanded={expanded === item.id}
                onToggle={() => toggle(item.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
