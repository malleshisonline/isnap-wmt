import { CalendarDays, Check, Phone, SquareCheckBig, UserPlus, Users, X, Zap } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { errorMessage } from "../../../lib/errorMessage";
import EditLeadDrawer from "../../admin/leads/components/EditLeadDrawer";
import FollowUpDrawer from "../../admin/leads/components/FollowUpDrawer";
import { LEAD_STATUSES } from "../../admin/leads/schemas/leadSchema";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { useLeadSummary } from "../hooks/useLeadSummary";
import DashboardCard from "./DashboardCard";
import LeadsPipeline from "./LeadsPipeline";
import RecentLeads from "./RecentLeads";
import StatTile from "./StatTile";
import UpcomingFollowUps from "./UpcomingFollowUps";

const colorOf = (status) => LEAD_STATUSES.find((s) => s.value === status).color;

function GrowthCard() {
  return (
    <section className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-linear-to-br from-[#f1faef] to-[#d9f2d5] p-5 dark:from-[#172019] dark:to-[#1d3a20] lg:col-span-2 xl:col-span-3">
      <div>
        <p className="text-base font-bold text-[#14461a] dark:text-green-200">Turn More Leads into Business</p>
        <p className="mt-1.5 text-sm text-ink">Follow up on time and keep every lead moving.</p>
      </div>
      <svg viewBox="0 0 90 90" className="w-20 shrink-0" aria-hidden="true">
        {[[4, 22], [25, 34], [46, 46], [67, 60]].map(([x, h], i) => (
          <rect key={x} x={x} y={88 - h} width="16" height={h} rx="3" fill="#3fa535" opacity={0.4 + i * 0.2} />
        ))}
        <path d="M6 54C30 48 50 34 74 12M62 10l14 0 0 14" fill="none" stroke="#2f8a26" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </section>
  );
}

export default function LeadsDashboard() {
  const { can } = usePermissions();
  const leadsPath = `${useBasePath()}/leads`;
  const { data, isPending, isError, error, refetch } = useLeadSummary();
  const [viewing, setViewing] = useState(null);
  const [followUpLead, setFollowUpLead] = useState(null);

  if (isPending) {
    return (
      <div role="status" aria-label="Loading dashboard" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-field" />)}
      </div>
    );
  }
  if (isError) {
    return (
      <div role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">
        {errorMessage(error, "Couldn't load your dashboard.")}{" "}
        <button type="button" onClick={() => refetch()} className="cursor-pointer font-semibold underline">Try again</button>
      </div>
    );
  }

  const { counts, trends, recent, upcoming, overdueCount } = data;
  const tiles = [
    { key: "TOTAL", label: "Total Leads", icon: Users, color: "#2f9e2a", activity: "added", to: leadsPath },
    { key: "CONTACTED", label: "Contacted", icon: Phone, color: colorOf("CONTACTED"), activity: "contacted", to: `${leadsPath}/contacted` },
    { key: "WON", label: "Won", icon: Check, color: colorOf("WON"), activity: "won", to: `${leadsPath}/won` },
    { key: "LOST", label: "Lost", icon: X, color: colorOf("LOST"), activity: "lost", to: `${leadsPath}/lost` },
  ];
  const actions = [
    can("leads.create") && { label: "Add a Lead", icon: UserPlus, to: `${leadsPath}/add-lead` },
    can("leads.edit") && { label: "Update Status", icon: SquareCheckBig, to: leadsPath },
    can("leads.edit") && { label: "Schedule Follow-up", icon: CalendarDays, to: `${leadsPath}/contacted` },
  ].filter(Boolean);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        {tiles.map(({ key, ...tile }) => <StatTile key={key} {...tile} value={counts[key]} days={trends[key]} />)}
      </div>
      <div className="grid gap-3 xl:grid-cols-5">
        <LeadsPipeline counts={counts} leadsPath={leadsPath} className="xl:col-span-2" />
        <RecentLeads leads={recent} leadsPath={leadsPath} onView={setViewing} className="xl:col-span-3" />
      </div>
      <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-12">
        <UpcomingFollowUps
          leads={upcoming}
          overdueCount={overdueCount}
          leadsPath={leadsPath}
          onOpen={setFollowUpLead}
          className={actions.length ? "xl:col-span-5" : "lg:col-span-2 xl:col-span-9"}
        />
        {actions.length > 0 && (
          <DashboardCard title="Quick Actions" icon={Zap} className="xl:col-span-4">
            <div className="grid grid-cols-3 gap-3">
              {actions.map(({ label, icon: Icon, to }) => (
                <Link
                  key={label}
                  to={to}
                  className="flex flex-col items-center gap-2 rounded-xl border border-line px-2 py-4 text-center text-xs font-semibold text-[#268b1a] transition hover:border-[#3fa535] hover:bg-green-50 dark:text-green-400"
                >
                  <Icon size={24} aria-hidden="true" /> {label}
                </Link>
              ))}
            </div>
          </DashboardCard>
        )}
        <GrowthCard />
      </div>

      {viewing && <EditLeadDrawer lead={viewing} readOnly onClose={() => setViewing(null)} />}
      {followUpLead && (
        <FollowUpDrawer lead={followUpLead} canLog={can("leads.edit")} onClose={() => setFollowUpLead(null)} />
      )}
    </>
  );
}
