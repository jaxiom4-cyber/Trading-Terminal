import React from "react";

export interface PanelProps {
  /** Optional header content */
  header?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  /** If true, body is scrollable vertically */
  scrollable?: boolean;
  /** Additional class for the body wrapper */
  bodyClassName?: string;
}

/**
 * Panel — institutional dark surface container with optional scrollable body.
 *
 * Structure:
 *   <Panel>
 *     <PanelHeader slot />       ← passed via `header` prop
 *     <scrollable body />        ← children
 *   </Panel>
 */
export function Panel({
  header,
  children,
  className = "",
  scrollable = true,
  bodyClassName = "",
}: PanelProps): React.ReactElement {
  return (
    <div
      className={[
        "flex flex-col",
        "bg-[var(--color-surface)]",
        "border border-[var(--color-border)]",
        "rounded-[var(--radius-md)]",
        "overflow-hidden",
        className,
      ].join(" ")}
    >
      {header !== undefined && (
        <div
          className={[
            "flex items-center justify-between",
            "px-3 py-2",
            "border-b border-[var(--color-border)]",
            "bg-[var(--color-surface-2)]",
            "flex-shrink-0",
          ].join(" ")}
        >
          {header}
        </div>
      )}
      <div
        className={[
          "flex-1",
          scrollable ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden",
          bodyClassName,
        ].join(" ")}
      >
        {children}
      </div>
    </div>
  );
}

/** Standardised panel title text */
export function PanelTitle({
  children,
}: {
  children: React.ReactNode;
}): React.ReactElement {
  return (
    <span className="text-xs font-semibold font-sans uppercase tracking-widest text-[var(--color-text-secondary)]">
      {children}
    </span>
  );
}
