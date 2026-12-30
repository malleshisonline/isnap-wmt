import { CalendarDays, Clock } from "lucide-react";
import { FOLLOW_UP_MODES } from "../../admin/leads/schemas/leadSchema";
import { followUpTime } from "../utils/formatTime";
import DashboardCard from "./DashboardCard";

export default function UpcomingFollowUps({ leads, overdueCount, leadsPath, onOpen, className }) {
  return (
    <DashboardCard title="Upcoming Follow-ups" icon={CalendarDays} viewAllTo={leadsPath} className={className}>
      {overdueCount > 0 && (
        <p className="mb-2 text-sm font-semibold text-red-600">{overdueCount} overdue</p>
      )}
      {leads.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">No follow-ups scheduled.</p>
      ) : (
        <ul>
          {leads.map((lead) => {
            const overdue = new Date(lead.followUpAt) < new Date();
            const mode = FOLLOW_UP_MODES.find((m) => m.value === lead.followUpMode);
            return (
              <li key={lead.id}>
                <button
                  type="button"
                  onClick={() => onOpen(lead)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-md px-1 py-2 text-left text-sm text-ink hover:bg-field"
                >
                  <Clock size={17} className={`shrink-0 ${overdue ? "text-red-600" : "text-muted"}`} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <b className={overdue ? "text-red-600" : ""}>
                      {followUpTime(lead.followUpAt)}{overdue && " (overdue)"}
                    </b>
                    {" – "}Follow up with {lead.customerName}
                  </span>
                  {mode && (
                    <span className="shrink-0 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                      {mode.label}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
