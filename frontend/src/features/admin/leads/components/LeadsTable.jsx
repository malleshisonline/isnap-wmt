import { Eye, SquarePen, Trash2 } from "lucide-react";
import { LEAD_STATUSES } from "../schemas/leadSchema";

const th = "px-4 py-4 text-center text-sm font-semibold text-gray-800";
const td = "px-4 py-4 text-center text-sm text-gray-600";
const action = "grid size-9 cursor-pointer place-items-center rounded-md";

export default function LeadsTable({ leads, startIndex, loading, onView, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px]">
        <thead className="bg-[#f1f4f8]">
          <tr>
            {["S.no", "Customer Name", "Mobile Number", "Lead Details", "Team", "Status", "Action"].map((h) => (
              <th key={h} scope="col" className={th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }, (_, i) => (
              <tr key={i}>
                <td colSpan={7} className="p-3"><div className="h-8 animate-pulse rounded bg-gray-100" /></td>
              </tr>
            ))}

          {!loading && leads.length === 0 && (
            <tr><td colSpan={7} className="p-10 text-center text-gray-500">No leads found.</td></tr>
          )}

          {!loading &&
            leads.map((lead, i) => {
              const status = LEAD_STATUSES.find((s) => s.value === lead.status);
              return (
                <tr key={lead.id} className="even:bg-[#f1f4f8]/70">
                  <td className={td}>{startIndex + i + 1}</td>
                  <td className={td}>{lead.customerName}</td>
                  <td className={td}>{lead.customerMobile}</td>
                  <td className={`${td} max-w-60 truncate`}>{lead.leadDetails}</td>
                  <td className={td}>{lead.team?.name ?? "-"}</td>
                  <td className={`${td} ${status?.className ?? ""}`}>{status?.label ?? lead.status}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-center gap-2">
                      <button aria-label={`View ${lead.customerName}`} onClick={() => onView(lead)} className={`${action} bg-slate-100 text-slate-700`}><Eye size={16} /></button>
                      <button aria-label={`Edit ${lead.customerName}`} onClick={() => onEdit(lead)} className={`${action} bg-orange-50 text-orange-500`}><SquarePen size={16} /></button>
                      <button aria-label={`Delete ${lead.customerName}`} onClick={() => onDelete(lead)} className={`${action} bg-red-50 text-red-500`}><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
        </tbody>
      </table>
    </div>
  );
}