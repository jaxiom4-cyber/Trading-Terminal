"use client";

import React from "react";
import { useTheme } from "./ThemeProvider";

function SunIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2"     x2="12" y2="5" />
      <line x1="12" y1="19"    x2="12" y2="22" />
      <line x1="2"  y1="12"    x2="5"  y2="12" />
      <line x1="19" y1="12"    x2="22" y2="12" />
      <line x1="4.93"  y1="4.93"  x2="6.76"  y2="6.76" />
      <line x1="17.24" y1="17.24" x2="19.07" y2="19.07" />
      <line x1="4.93"  y1="19.07" x2="6.76"  y2="17.24" />
      <line x1="17.24" y1="6.76"  x2="19.07" y2="4.93" />
    </svg>
  );
}

function MoonIcon(): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      width="13"
      height="13"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

export function ThemeToggle(): React.ReactElement {
  const { theme, toggle } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      onClick={toggle}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      title={isDark ? "Light mode" : "Dark mode"}
      className={[
        "flex items-center justify-center",
        "w-6 h-6 rounded",
        "text-[var(--color-text-muted)]",
        "hover:text-[var(--color-text-secondary)]",
        "hover:bg-[var(--color-surface-3)]",
        "transition-colors duration-100",
      ].join(" ")}
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}
