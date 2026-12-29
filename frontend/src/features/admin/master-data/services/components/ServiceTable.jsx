import { Calculator, Eye, SquarePen } from "lucide-react";

const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95";
const HEADINGS = ["S.no", "Service", "Code", "Group", "Department", "Pricing plans", "Marketplaces", "Status", "Action"];

export default function ServiceTable({ services, startIndex, loading, onView, onEdit, onPreview, onToggle }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px]">
        <thead className="bg-thead">
          <tr>{HEADINGS.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {loading && <tr><td colSpan={9} className="p-12 text-center text-muted">Loading...</td></tr>}
          {!loading && services.length === 0 && (
            <tr><td colSpan={9} className="p-12 text-center text-muted">No services found.</td></tr>
          )}
          {!loading && services.map((service, index) => (
            <tr key={service.id} className="border-t border-line hover:bg-field/50">
              <td className={td}>{startIndex + index + 1}</td>
              <td className={td}>{service.name}</td>
              <td className={td}>{service.serviceCode}</td>
              <td className={td}>{service.group?.name ?? "-"}</td>
              <td className={td}>{service.department?.name ?? "-"}</td>
              <td className={td}>{service.pricingPlans.filter((p) => p.status === "ACTIVE").map((p) => p.name).join(", ") || "-"}</td>
              <td className={td}>{service.needsMarketplaces ? service.marketplaces.length : "Not needed"}</td>
              <td className={td}>
                <button
                  type="button"
                  disabled={!onToggle}
                  onClick={() => onToggle(service)}
                  className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium disabled:cursor-default ${service.status === "ACTIVE" ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}
                >
                  {service.status === "ACTIVE" ? "Active" : "Inactive"}
                </button>
                {service.missing.length > 0 && (
                  <span className="mt-1 block text-xs text-red-600" title={service.missing.join(" ")}>Setup incomplete</span>
                )}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${service.name}`} onClick={() => onView(service)} className={`${action} bg-field text-ink`}><Eye size={16} /></button>
                  {onPreview && (
                    <button aria-label={`Preview price for ${service.name}`} onClick={() => onPreview(service)} className={`${action} bg-green-50 text-green-700`}><Calculator size={16} /></button>
                  )}
                  {onEdit && (
                    <button aria-label={`Edit ${service.name}`} onClick={() => onEdit(service)} className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}><SquarePen size={16} /></button>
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
