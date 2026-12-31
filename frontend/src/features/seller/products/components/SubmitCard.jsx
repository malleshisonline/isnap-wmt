// The shell both forms share
export default function SubmitCard({ icon: Icon, iconStyle, title, description, children }) {
  return (
    <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <div className="flex items-start gap-4">
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${iconStyle}`}>
          <Icon size={28} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}
