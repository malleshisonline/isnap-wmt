import DocumentStatus from "./DocumentStatus";

// Icon, name and status on the left; whatever the document needs on the right.
export default function DocumentCard({ type, icon: Icon, title, hint, complete, children }) {
  return (
    <section aria-labelledby={`${type}-title`} className="grid gap-4 rounded-xl border border-line bg-surface p-4 @4xl:grid-cols-[18rem_minmax(0,1fr)] @4xl:gap-6">
      <div className="flex items-start gap-4">
        <div className="grid size-16 shrink-0 place-items-center rounded-xl bg-green-100 text-[#14461a] @4xl:size-20 dark:bg-green-950 dark:text-green-300">
          <Icon size={38} strokeWidth={1.75} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id={`${type}-title`} className="font-semibold text-ink">{title}</h2>
          <p className="mb-2 mt-0.5 text-sm text-muted">{hint}</p>
          <DocumentStatus complete={complete} />
        </div>
      </div>
      <div className="min-w-0 @4xl:border-l @4xl:border-line @4xl:pl-6">{children}</div>
    </section>
  );
}
