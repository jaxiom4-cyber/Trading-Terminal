"use client";

import React from "react";
import { useMarketNews, type NewsItem } from "@/hooks/useMarketNews";

type Region = "US" | "UK" | "CN";

const UK_SOURCES = new Set(["FT", "FINANCIAL TIMES", "BBC", "GUARDIAN", "TELEGRAPH", "SKY NEWS", "CITYAM"]);
const CN_SOURCES = new Set(["SCMP", "XINHUA", "CAIXIN", "GLOBAL TIMES", "PBOC"]);

function regionOf(source: string): Region {
  const s = source.toUpperCase();
  if (UK_SOURCES.has(s)) return "UK";
  if (CN_SOURCES.has(s)) return "CN";
  return "US";
}

const REGION_COLOUR: Record<Region, string> = {
  US: "#a3a3c2",
  UK: "#60a5fa",
  CN: "#f87171",
};

function timeAgo(ts: number): string {
  if (!ts) return "";
  const diff = Math.floor(Date.now() / 1000 - ts);
  if (diff < 60)   return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;
  return `${Math.floor(diff / 3600)}h`;
}

function NewsRow({ item }: { item: NewsItem }): React.ReactElement {
  const region = regionOf(item.source);
  const colour = REGION_COLOUR[region];
  const ago    = timeAgo(item.datetime);

  function handleClick() {
    if (item.url) window.open(item.url, "_blank", "noopener,noreferrer");
  }

  return (
    <button
      onClick={handleClick}
      className="w-full text-left px-3 py-2.5 border-b border-[var(--color-border)] hover:bg-[var(--color-surface-2)] transition-colors duration-100 group"
      style={{ cursor: item.url ? "pointer" : "default" }}
      title={item.headline}
    >
      {/* Source + region + time */}
      <div className="flex items-center gap-1.5 mb-1">
        <span
          className="text-2xs font-bold font-mono"
          style={{ color: colour }}
        >
          {region}
        </span>
        <span className="text-2xs font-mono text-[var(--color-text-muted)]">
          {item.source.toUpperCase()}
        </span>
        {ago && (
          <span className="ml-auto text-2xs font-mono text-[var(--color-text-muted)] opacity-50 flex-shrink-0">
            {ago} ago
          </span>
        )}
      </div>

      {/* Headline */}
      <p className="text-xs font-mono text-[var(--color-text-secondary)] leading-relaxed group-hover:text-[var(--color-text-primary)] transition-colors line-clamp-3">
        {item.headline}
      </p>
    </button>
  );
}

export function NewsPanel(): React.ReactElement {
  const items = useMarketNews();

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Column header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-[var(--color-border)] bg-[var(--color-surface-2)] flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="block w-1.5 h-1.5 rounded-full bg-[var(--color-accent)] animate-pulse" />
          <span className="text-2xs font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
            Live News
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-2xs font-mono" style={{ color: "#a3a3c2" }}>US</span>
          <span className="text-2xs font-mono" style={{ color: "#60a5fa" }}>UK</span>
          <span className="text-2xs font-mono" style={{ color: "#f87171" }}>CN</span>
        </div>
      </div>

      {/* Scrollable news list */}
      <div className="overflow-y-auto flex-1">
        {items.map((item) => (
          <NewsRow key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}
