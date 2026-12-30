import { Eye, MessageSquareText, SquarePen, Store, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { LEAD_CONTACT_OUTCOMES, LEAD_STATUSES } from "../schemas/leadSchema";
import { formatPhone } from "../utils/formatPhone";

const th = "whitespace-nowrap px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-ink";
const td = "px-4 py-3 text-left align-middle text-sm text-muted";
const checkbox = "size-4 cursor-pointer align-middle accent-[#3fa535]";

// The label is always visible, so nobody has to guess what an icon does.
function RowAction({ icon: Icon, label, name, tone = "text-muted", to, state, onClick }) {
  const props = {
    "aria-label": `${label}: ${name}`,
    className: `flex min-w-16 shrink-0 cursor-pointer flex-col items-center gap-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-medium leading-none transition hover:bg-field ${tone}`,
  };
  const content = <><Icon size={17} aria-hidden="true" />{label}</>;
  return to
    ? <Link to={to} state={state} {...props}>{content}</Link>
    : <button type="button" onClick={onClick} {...props}>{content}</button>;
}

export default function LeadsTable({
  leads,
  startIndex,
  loading,
  onView,
  onEdit,
  onDelete,
  onFollowUps,
  showAssignee = false,
  selectedIds = [],
  onSelect, // (ids, selected): pass it to show the checkboxes
  createSellerPath, // pass it to show "Create seller" on Won leads
}) {
  const headings = [
    "#", "Customer", "Contact", "Lead details", ...(showAssignee ? ["Assigned to"] : []), "Status", "Actions",
  ];
  const columnCount = headings.length + (onSelect ? 1 : 0);
  const pageIds = leads.map((lead) => lead.id);
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1000px]">
        <thead className="bg-thead">
          <tr>
            {onSelect && (
              <th scope="col" className={`${th} w-10`}>
                <input
                  type="checkbox"
                  aria-label="Select all leads on this page"
                  checked={allSelected}
                  onChange={(e) => onSelect(pageIds, e.target.checked)}
                  className={checkbox}
                />
              </th>
            )}
            {headings.map((h) => <th key={h} scope="col" className={th}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {loading &&
            Array.from({ length: 5 }, (_, i) => (
              <tr key={i}>
                <td colSpan={columnCount} className="p-3">
                  <div className="h-12 animate-pulse rounded-lg bg-field" />
                </td>
              </tr>
            ))}

          {!loading && leads.length === 0 && (
            <tr>
              <td colSpan={columnCount} className="p-12 text-center text-muted">No leads found.</td>
            </tr>
          )}

          {!loading &&
            leads.map((lead, i) => {
              const status = LEAD_STATUSES.find((s) => s.value === lead.status);
              const outcome = LEAD_CONTACT_OUTCOMES.find((o) => o.value === lead.contactOutcome);
              const name = lead.customerName;
              return (
                <tr key={lead.id} className="border-t border-line transition-colors hover:bg-field/50">
                  {onSelect && (
                    <td className={td}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${name}`}
                        checked={selectedIds.includes(lead.id)}
                        onChange={(e) => onSelect([lead.id], e.target.checked)}
                        className={checkbox}
                      />
                    </td>
                  )}
                  <td className={td}>{startIndex + i + 1}</td>
                  <td className={`${td} max-w-48`}>
                    <p className="truncate font-semibold text-ink" title={name}>{name}</p>
                    {lead.businessName && <p className="mt-0.5 truncate text-xs" title={lead.businessName}>{lead.businessName}</p>}
                  </td>
                  <td className={`${td} max-w-56`}>
                    <p className="whitespace-nowrap text-ink">{formatPhone(lead.phone)}</p>
                    <p className="mt-0.5 truncate text-xs" title={lead.email}>{lead.email}</p>
                  </td>
                  <td className={`${td} max-w-60`}>
                    <p className="line-clamp-2" title={lead.details ?? undefined}>{lead.details || "—"}</p>
                  </td>
                  {showAssignee && (
                    <td className={`${td} max-w-40`}>
                      {lead.assignedTo
                        ? <p className="truncate text-ink" title={lead.assignedTo.user.name}>{lead.assignedTo.user.name}</p>
                        : <span className="italic">Unassigned</span>}
                    </td>
                  )}
                  <td className={`${td} whitespace-nowrap`}>
                    <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status?.className ?? "text-gray-500"}`}>
                      {status?.label ?? lead.status}
                    </span>
                    {lead.status === "CONTACTED" && outcome && <p className="mt-1 text-xs">{outcome.label}</p>}
                  </td>
                  <td className="px-2 py-2">
                    {/* "Create seller" comes last, so the other actions line up in every row. */}
                    <div className="flex">
                      <RowAction icon={Eye} label="View" name={name} onClick={() => onView(lead)} />
                      <RowAction icon={MessageSquareText} label="Follow-up" name={name} tone="text-sky-600" onClick={() => onFollowUps(lead)} />
                      {onEdit && <RowAction icon={SquarePen} label="Edit" name={name} tone="text-orange-500" onClick={() => onEdit(lead)} />}
                      {onDelete && <RowAction icon={Trash2} label="Delete" name={name} tone="text-red-500" onClick={() => onDelete(lead)} />}
                      {createSellerPath && lead.status === "WON" && (
                        <RowAction icon={Store} label="Create seller" name={name} tone="text-[#268b1a]" to={createSellerPath} state={{ leadId: lead.id }} />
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
