// One figure with an icon, for the row of summary cards on top of a page
export default function StatCard({ icon: Icon, label, value, children }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-line bg-surface p-4 shadow-sm sm:px-6">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-green-100 text-green-700">
        <Icon size={24} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted">{label}</p>
        {value && <p className="mt-0.5 text-xl font-bold text-ink">{value}</p>}
        {children}
      </div>
    </div>
  );
}
