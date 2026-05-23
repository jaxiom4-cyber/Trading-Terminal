"use client";

import React, { useEffect, useRef, useState } from "react";

export interface PriceCellProps {
  value: number;
  /** Number of decimal places to display */
  decimals?: number;
  /** Display prefix (e.g. "$") */
  prefix?: string;
  /** Additional className */
  className?: string;
}

type Flash = "up" | "down" | null;

function formatPrice(value: number, decimals: number): string {
  return value.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/**
 * PriceCell — renders a price and briefly shifts text colour on tick direction.
 * No background flash — text colour transition is the only feedback, keeping
 * the interface calm and readable for extended professional use.
 */
export function PriceCell({
  value,
  decimals = 2,
  prefix = "",
  className = "",
}: PriceCellProps): React.ReactElement {
  const prevRef = useRef<number | null>(null);
  const [flash, setFlash] = useState<Flash>(null);
  const clearRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const prev = prevRef.current;
    if (prev === null) {
      prevRef.current = value;
      return;
    }
    if (value === prev) return;

    const direction: Flash = value > prev ? "up" : "down";
    prevRef.current = value;

    if (clearRef.current !== null) clearTimeout(clearRef.current);

    setFlash(direction);
    clearRef.current = setTimeout(() => {
      setFlash(null);
      clearRef.current = null;
    }, 400);

    return () => {
      if (clearRef.current !== null) clearTimeout(clearRef.current);
    };
  }, [value]);

  // Text colour briefly shifts to positive/negative then fades back to primary
  const colorClass =
    flash === "up"
      ? "text-[var(--color-positive)]"
      : flash === "down"
        ? "text-[var(--color-negative)]"
        : "text-[var(--color-text-primary)]";

  return (
    <span
      className={[
        "inline-block tabular-nums font-mono text-right",
        "transition-colors duration-[400ms]",
        colorClass,
        className,
      ].join(" ")}
    >
      {prefix}
      {formatPrice(value, decimals)}
    </span>
  );
}
