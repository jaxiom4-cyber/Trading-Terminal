export default function NotFound(): React.ReactElement {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-3">
      <span className="text-4xl font-mono text-[var(--color-text-muted)]">404</span>
      <p className="text-sm text-[var(--color-text-secondary)]">Page not found</p>
    </div>
  );
}
