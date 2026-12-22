export function Notice({ message, onDismiss }) {
  if (!message) return null;
  return (
    <p role="status" className="flex justify-between rounded-md bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-900/30 dark:text-green-300">
      {message}
      <button onClick={onDismiss} className="cursor-pointer" aria-label="Dismiss">✕</button>
    </p>
  );
}

export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600 dark:bg-red-950/40">
      {message}
    </p>
  );
}

export function Panel({ title, subtitle, badge, children }) {
  return (
    <section className="min-h-[28rem] overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-muted">{subtitle}</p>}
        </div>
        {badge && (
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-[#268b1a]">{badge}</span>
        )}
      </div>
      {children}
    </section>
  );
}

export const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
export const td = "px-4 py-4 text-center text-sm text-muted";
export const iconButton = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40";

export function TableRows({ loading, empty, colSpan, emptyText, children }) {
  if (loading) {
    return Array.from({ length: 4 }, (_, i) => (
      <tr key={i}><td colSpan={colSpan} className="p-3"><div className="h-12 animate-pulse rounded-lg bg-field" /></td></tr>
    ));
  }
  if (empty) {
    return <tr><td colSpan={colSpan} className="p-12 text-center text-muted">{emptyText}</td></tr>;
  }
  return children;
}
