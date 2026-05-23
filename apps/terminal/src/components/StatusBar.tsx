import { Clock } from "./Clock";
import { ConnectionStatus } from "./ConnectionStatus";
import { WorldClocks } from "./WorldClocks";
import { ThemeToggle } from "./ThemeToggle";

/**
 * StatusBar — top-of-screen strip showing connection state, clock, session info.
 * Height is fixed (h-9) so workspace layout can offset correctly.
 */
export function StatusBar(): React.ReactElement {
  return (
    <header
      className={[
        "flex items-center justify-between",
        "px-4 h-9 flex-shrink-0",
        "bg-[var(--color-surface)]",
        "border-b border-[var(--color-border)]",
        "z-[var(--z-overlay)]",
      ].join(" ")}
    >
      {/* Left: product name */}
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold text-[var(--color-accent)] tracking-widest uppercase">
          AXM
        </span>
        <span className="text-xs text-[var(--color-text-muted)] hidden sm:block">
          AXM Terminal
        </span>
      </div>

      {/* Center: world clocks */}
      <div className="hidden md:flex">
        <WorldClocks />
      </div>

      {/* Right: connection + clock + theme toggle */}
      <div className="flex items-center gap-3">
        <ConnectionStatus />
        <Clock />
        <ThemeToggle />
      </div>
    </header>
  );
}
