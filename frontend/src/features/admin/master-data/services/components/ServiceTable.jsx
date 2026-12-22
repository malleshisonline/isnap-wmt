import { Eye, SquarePen } from "lucide-react";

const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95";

const formatCost = (cost) => {
  if (cost == null || cost === "") return "-";
  const amount = Number(cost);
  return Number.isFinite(amount)
    ? `₹${amount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : "-";
};

export default function ServiceTable({ services, startIndex, loading, onView, onEdit }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px]">
        <thead className="bg-thead">
          <tr>
            {["S.no", "Service Name", "Code", "Team", "Default Cost", "Duration", "SLA (days)", "Status", "Action"].map((heading) => (
              <th key={heading} scope="col" className={th}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, index) => (
            <tr key={index}>
              <td colSpan={9} className="p-3"><div className="h-12 animate-pulse rounded-lg bg-field" /></td>
            </tr>
          ))}
          {!loading && services.length === 0 && (
            <tr><td colSpan={9} className="p-12 text-center text-muted">No services found.</td></tr>
          )}
          {!loading && services.map((service, index) => (
            <tr key={service.id} className="border-t border-line transition-colors hover:bg-field/50">
              <td className={td}>{startIndex + index + 1}</td>
              <td className={td}>{service.name}</td>
              <td className={td}>{service.serviceCode}</td>
              <td className={td}>{service.department?.name ?? service.team?.name ?? "-"}</td>
              <td className={td}>{formatCost(service.defaultCost)}</td>
              <td className={td}>{service.defaultDuration || "-"}</td>
              <td className={td}>{service.defaultDays ?? "-"}</td>
              <td className={td}>
                <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${service.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}>
                  {service.status === "ACTIVE" ? "Active" : "Inactive"}
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${service.name}`} onClick={() => onView(service)} className={`${action} bg-field text-ink`}>
                    <Eye size={16} />
                  </button>
                  {onEdit && (
                    <button aria-label={`Edit ${service.name}`} onClick={() => onEdit(service)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}>
                    <SquarePen size={16} />
                  </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}