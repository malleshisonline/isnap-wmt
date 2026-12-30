import { List, Phone } from "lucide-react";
import { LEAD_STATUSES } from "../../admin/leads/schemas/leadSchema";
import { formatPhone } from "../../admin/leads/utils/formatPhone";
import { timeAgo } from "../utils/formatTime";
import DashboardCard from "./DashboardCard";

const cell = "px-3 py-2.5 text-left text-sm";

export default function RecentLeads({ leads, leadsPath, onView, className }) {
  return (
    <DashboardCard title="Recent Leads" icon={List} viewAllTo={leadsPath} className={className}>
      {leads.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted">No leads yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead className="bg-thead">
              <tr>
                {["Name", "Contact", "Status", "Last Activity", "Action"].map((h) => (
                  <th key={h} scope="col" className={`${cell} font-semibold text-muted`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {leads.map((lead) => {
                const status = LEAD_STATUSES.find((s) => s.value === lead.status);
                return (
                  <tr key={lead.id} className="border-t border-line first:border-t-0">
                    <td className={`${cell} max-w-48`}>
                      <div className="flex items-center gap-3">
                        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-gray-500 text-sm font-semibold text-white">
                          {lead.customerName.charAt(0).toUpperCase()}
                        </span>
                        <span className="truncate text-ink" title={lead.customerName}>{lead.customerName}</span>
                      </div>
                    </td>
                    <td className={`${cell} whitespace-nowrap text-ink`}>
                      <Phone size={14} className="mr-2 inline text-muted" aria-hidden="true" />
                      {formatPhone(lead.phone)}
                    </td>
                    <td className={cell}>
                      <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status?.className ?? ""}`}>
                        {status?.label ?? lead.status}
                      </span>
                    </td>
                    <td className={`${cell} whitespace-nowrap text-ink`}>{timeAgo(lead.lastActivityAt)}</td>
                    <td className={cell}>
                      <button
                        type="button"
                        onClick={() => onView(lead)}
                        aria-label={`View ${lead.customerName}`}
                        className="cursor-pointer rounded-md border border-[#3fa535] px-3 py-1 text-sm font-semibold text-[#268b1a] hover:bg-green-50 dark:text-green-400"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
