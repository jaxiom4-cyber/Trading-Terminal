"use client";

import { useEffect, useState } from "react";

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "America/New_York",
  });
}

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "2-digit",
    timeZone: "America/New_York",
  });
}

export function Clock(): React.ReactElement {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <div className="w-32" />;

  return (
    <div className="flex items-center gap-2 font-mono text-xs">
      <span className="text-[var(--color-text-muted)]">{formatDate(now)}</span>
      <span className="text-[var(--color-text-secondary)] tabular-nums">
        {formatTime(now)} ET
      </span>
    </div>
  );
}
