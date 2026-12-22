import { Eye, SquarePen, Trash2 } from "lucide-react";
import { LEAD_CONTACT_OUTCOMES, LEAD_STATUSES } from "../schemas/leadSchema";

const th = "whitespace-nowrap px-4 py-4 text-center text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-4 py-4 text-center text-sm text-muted";
const action = "grid size-9 cursor-pointer place-items-center rounded-lg transition hover:brightness-95";

export default function LeadsTable({
  leads,
  startIndex,
  loading,
  onView,
  onEdit,
  onDelete,
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[820px]">
        <thead className="bg-thead">
          <tr>
            {[
              "S.no",
              "Customer Name",
              "Mobile Number",
              "Lead Details",
              "Email",
              "Status",
              "Action",
            ].map((h) => (
              <th key={h} scope="col" className={th}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }, (_, i) => (
              <tr key={i}>
                <td colSpan={7} className="p-3">
                  <div className="h-12 animate-pulse rounded-lg bg-field" />
                </td>
              </tr>
            ))}

          {!loading && leads.length === 0 && (
            <tr>
              <td colSpan={7} className="p-12 text-center text-muted">
                No leads found.
              </td>
            </tr>
          )}

          {!loading &&
            leads.map((lead, i) => {
              const status = LEAD_STATUSES.find((s) => s.value === lead.status);
              const contactOutcome = LEAD_CONTACT_OUTCOMES.find(
                (outcome) => outcome.value === lead.contactOutcome,
              );
              return (
                <tr key={lead.id} className="border-t border-line transition-colors hover:bg-field/50">
                  <td className={td}>{startIndex + i + 1}</td>
                  <td className={td}>{lead.customerName}</td>
                  <td className={td}>{lead.phone}</td>
                  <td className={`${td} max-w-60 truncate`}>{lead.details}</td>
                  <td className={td}>{lead.email}</td>
                  <td className={td}>
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${status?.className ?? "text-gray-500"}`}
                    >
                      {status?.label ?? lead.status}
                    </span>
                    {lead.status === "CONTACTED" && contactOutcome && (
                      <p className="mt-1 text-xs text-muted">{contactOutcome.label}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-center gap-2">
                      <button
                        aria-label={`View ${lead.customerName}`}
                        onClick={() => onView(lead)}
                        className={`${action} bg-field text-ink`}
                      >
                        <Eye size={16} />
                      </button>
                      {onEdit && (
                        <button
                        aria-label={`Edit ${lead.customerName}`}
                        onClick={() => onEdit(lead)}
                        className={`${action} bg-orange-50 text-orange-500 dark:bg-orange-950/40`}
                      >
                        <SquarePen size={16} />
                      </button>
                      )}
                      {onDelete && (
                        <button
                        aria-label={`Delete ${lead.customerName}`}
                        onClick={() => onDelete(lead)}
                        className={`${action} bg-red-50 text-red-500 dark:bg-red-950/40`}
                      >
                        <Trash2 size={16} />
                      </button>
                      )}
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
