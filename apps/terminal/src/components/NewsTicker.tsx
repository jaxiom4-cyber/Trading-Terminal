"use client";

import React from "react";
import { useMarketNews, type NewsItem } from "@/hooks/useMarketNews";

// ── Region classification ─────────────────────────────────────────────────
type Region = "US" | "UK" | "CN";

const UK_SOURCES  = new Set(["FT", "FINANCIAL TIMES", "BBC", "GUARDIAN", "TELEGRAPH", "SKY NEWS", "CITYAM"]);
const CN_SOURCES  = new Set(["SCMP", "XINHUA", "CAIXIN", "GLOBAL TIMES", "PBOC"]);

function regionOf(source: string): Region {
  const s = source.toUpperCase();
  if (UK_SOURCES.has(s)) return "UK";
  if (CN_SOURCES.has(s)) return "CN";
  return "US";
}

const REGION_STYLE: Record<Region, { label: string; colour: string; bg: string; border: string }> = {
  US: { label: "US",  colour: "#a3a3c2", bg: "rgba(163,163,194,0.06)", border: "rgba(163,163,194,0.18)" },
  UK: { label: "UK",  colour: "#60a5fa", bg: "rgba(96,165,250,0.06)",  border: "rgba(96,165,250,0.18)"  },
  CN: { label: "CN",  colour: "#f87171", bg: "rgba(248,113,113,0.06)", border: "rgba(248,113,113,0.18)" },
};

function timeAgo(ts: number): string {
  if (!ts) return "";
  const diff = Math.floor((Date.now() / 1000) - ts);
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

// ── Featured card ─────────────────────────────────────────────────────────
function FeaturedCard({ item }: { item: NewsItem }): React.ReactElement {
  const region = regionOf(item.source);
  const style  = REGION_STYLE[region];
  const ago    = timeAgo(item.datetime);

  function handleClick() {
    if (item.url) window.open(item.url, "_blank", "noopener,noreferrer");
  }

  return (
    <button
      onClick={handleClick}
      className="flex flex-col justify-between flex-1 min-w-0 h-full px-3 py-2 text-left transition-colors duration-100 hover:bg-[var(--color-surface-2)] border-r border-[var(--color-border)] last:border-r-0 group"
      style={{ cursor: item.url ? "pointer" : "default" }}
      title={item.headline}
    >
      {/* Top row: region badge + source + time */}
      <div className="flex items-center gap-1.5 mb-1">
        <span
          className="text-2xs font-bold font-mono px-1 py-px rounded"
          style={{ color: style.colour, background: style.bg, border: `1px solid ${style.border}` }}
        >
          {style.label}
        </span>
        <span className="text-2xs font-mono font-semibold" style={{ color: style.colour }}>
          {item.source.toUpperCase()}
        </span>
        {ago && (
          <span className="text-2xs font-mono text-[var(--color-text-muted)] ml-auto opacity-60">
            {ago}
          </span>
        )}
      </div>

      {/* Headline */}
      <p className="text-2xs font-mono text-[var(--color-text-secondary)] leading-relaxed line-clamp-2 group-hover:text-[var(--color-text-primary)] transition-colors">
        {item.headline}
      </p>
    </button>
  );
}

// ── Main component ────────────────────────────────────────────────────────
export function NewsTicker(): React.ReactElement {
  const items = useMarketNews();

  // Pick best headline per region for featured cards
  const featured: NewsItem[] = [];
  const seen = new Set<Region>();
  for (const item of items) {
    const r = regionOf(item.source);
    if (!seen.has(r)) { seen.add(r); featured.push(item); }
    if (featured.length === 3) break;
  }
  // Fill missing regions with any item
  if (featured.length < 3) {
    for (const item of items) {
      if (!featured.includes(item)) { featured.push(item); }
      if (featured.length === 3) break;
    }
  }

  // Remaining items for the ticker
  const tickerItems = items.filter((item) => !featured.includes(item));

  return (
    <div className="flex-shrink-0 border-b border-[var(--color-border)]">

      {/* ── Row 1: featured clickable headlines ── */}
      <div className="flex h-14 border-b border-[var(--color-border)]">
        {/* Label */}
        <div className="flex-shrink-0 flex flex-col items-center justify-center gap-1 px-3 border-r border-[var(--color-border)] bg-[var(--color-surface)]">
          <span className="block w-1.5 h-1.5 rounded-full bg-[var(--color-accent)] animate-pulse" />
          <span className="text-2xs font-bold uppercase tracking-widest text-[var(--color-accent)]" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}>
            News
          </span>
        </div>

        {/* 3 featured cards */}
        <div className="flex flex-1 min-w-0 bg-[var(--color-surface)]">
          {featured.map((item) => (
            <FeaturedCard key={item.id} item={item} />
          ))}
        </div>
      </div>

      {/* ── Row 2: scrolling ticker for remaining headlines ── */}
      {tickerItems.length > 0 && (
        <div className="h-6 flex items-center bg-[var(--color-surface)] overflow-hidden">
          <div className="flex-shrink-0 px-3 border-r border-[var(--color-border)] h-full flex items-center">
            <span className="text-2xs font-mono text-[var(--color-text-muted)] uppercase tracking-widest">More</span>
          </div>
          <div className="flex-1 overflow-hidden">
            <div className="ticker-track">
              {[0, 1].map((copy) => (
                <span key={copy} aria-hidden={copy === 1}>
                  {tickerItems.map((item, i) => {
                    const region = regionOf(item.source);
                    const col    = REGION_STYLE[region].colour;
                    return (
                      <span key={i} className="inline-flex items-center">
                        {i > 0 && <span className="mx-4 text-[var(--color-border)]">·</span>}
                        <span className="text-2xs font-bold font-mono mr-1.5" style={{ color: col }}>
                          {item.source.toUpperCase()}
                        </span>
                        <span className="text-2xs font-mono text-[var(--color-text-muted)]">
                          {item.headline}
                        </span>
                      </span>
                    );
                  })}
                  <span className="mx-6 text-[var(--color-border)]">· · ·</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
