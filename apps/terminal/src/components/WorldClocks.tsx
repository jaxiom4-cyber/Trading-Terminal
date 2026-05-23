"use client";

import { useEffect, useState } from "react";

const CITIES = [
  { label: "LDN", tz: "Europe/London"    },
  { label: "NY",  tz: "America/New_York" },
  { label: "CHI", tz: "America/Chicago"  },
  { label: "DXB", tz: "Asia/Dubai"       },
  { label: "HKG", tz: "Asia/Hong_Kong"   },
  { label: "TYO", tz: "Asia/Tokyo"       },
  { label: "SYD", tz: "Australia/Sydney" },
];

function formatCity(date: Date, tz: string): string {
  return date.toLocaleTimeString("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function WorldClocks(): React.ReactElement | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return <div className="w-96" />;

  return (
    <div className="flex items-center gap-4">
      {CITIES.map(({ label, tz }, i) => (
        <span key={label} className="flex items-center gap-1.5">
          {i > 0 && (
            <span className="text-[var(--color-border)] select-none">·</span>
          )}
          <span className="text-2xs font-mono text-[var(--color-text-muted)] tracking-wider">
            {label}
          </span>
          <span className="text-2xs font-mono font-semibold text-[var(--color-text-secondary)] tabular-nums">
            {formatCity(now, tz)}
          </span>
        </span>
      ))}
    </div>
  );
}
