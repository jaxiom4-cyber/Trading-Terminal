import React from "react";

export type BadgeVariant = "live" | "warning" | "error" | "neutral";

export interface BadgeProps {
  variant: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  live: [
    "bg-[var(--color-positive-muted)]",
    "text-[var(--color-positive)]",
    "border-[var(--color-positive)]",
  ].join(" "),
  warning: [
    "bg-[var(--color-warning-muted)]",
    "text-[var(--color-warning)]",
    "border-[var(--color-warning)]",
  ].join(" "),
  error: [
    "bg-[var(--color-negative-muted)]",
    "text-[var(--color-negative)]",
    "border-[var(--color-negative)]",
  ].join(" "),
  neutral: [
    "bg-[var(--color-neutral-muted)]",
    "text-[var(--color-text-secondary)]",
    "border-[var(--color-border)]",
  ].join(" "),
};

const INDICATOR_CLASSES: Record<BadgeVariant, string> = {
  live:    "bg-[var(--color-positive)]",
  warning: "bg-[var(--color-warning)]",
  error:   "bg-[var(--color-negative)]",
  neutral: "bg-[var(--color-neutral)]",
};

/**
 * Badge — compact status indicator with colour-coded variants.
 * Includes a small dot indicator for live/warning/error states.
 */
export function Badge({
  variant,
  children,
  className = "",
}: BadgeProps): React.ReactElement {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5",
        "px-2 py-0.5",
        "text-xs font-medium font-mono uppercase tracking-wide",
        "rounded-[var(--radius-sm)] border",
        VARIANT_CLASSES[variant],
        className,
      ].join(" ")}
    >
      <span
        className={[
          "inline-block w-1.5 h-1.5 rounded-full flex-shrink-0",
          INDICATOR_CLASSES[variant],
        ].join(" ")}
      />
      {children}
    </span>
  );
}
