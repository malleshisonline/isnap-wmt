import { Eye, SquarePen } from "lucide-react";

const th = "px-4 py-4 text-center text-sm font-semibold text-gray-800";
const td = "px-4 py-4 text-center text-sm text-gray-600";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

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
        <thead className="bg-[#f1f4f8]">
          <tr>
            {["S.no", "Service Name", "Code", "Team", "Default Cost", "Duration", "SLA (days)", "Status", "Action"].map((heading) => (
              <th key={heading} scope="col" className={th}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: 5 }, (_, index) => (
            <tr key={index}>
              <td colSpan={9} className="p-3"><div className="h-8 animate-pulse rounded bg-gray-100" /></td>
            </tr>
          ))}
          {!loading && services.length === 0 && (
            <tr><td colSpan={9} className="p-10 text-center text-gray-500">No services found.</td></tr>
          )}
          {!loading && services.map((service, index) => (
            <tr key={service.id} className="even:bg-[#f1f4f8]/70">
              <td className={td}>{startIndex + index + 1}</td>
              <td className={td}>{service.name}</td>
              <td className={td}>{service.serviceCode}</td>
              <td className={td}>{service.team?.name ?? "-"}</td>
              <td className={td}>{formatCost(service.defaultCost)}</td>
              <td className={td}>{service.defaultDuration || "-"}</td>
              <td className={td}>{service.defaultDays ?? "-"}</td>
              <td className={`${td} ${service.status === "ACTIVE" ? "text-green-600" : "text-gray-500"}`}>
                {service.status === "ACTIVE" ? "Active" : "Inactive"}
              </td>
              <td className="px-4 py-3">
                <div className="flex justify-center gap-2">
                  <button aria-label={`View ${service.name}`} onClick={() => onView(service)} className={`${action} bg-slate-100 text-slate-700`}>
                    <Eye size={16} />
                  </button>
                  <button aria-label={`Edit ${service.name}`} onClick={() => onEdit(service)} className={`${action} bg-orange-50 text-orange-500`}>
                    <SquarePen size={16} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}