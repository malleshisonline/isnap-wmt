import { ArrowRight, CalendarDays, CloudUpload, Headset, Package, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { SUPPORT_EMAIL } from "../../../../config/support";
import DashboardCard from "../../../dashboard/components/DashboardCard";
import { useDocuments } from "../../documents/hooks/useDocuments";

const documentsText = (data) => {
  if (!data) return "Complete your KYC documents";
  if (!data.required) return "No documents needed";
  return data.allComplete ? "All documents uploaded" : `${data.completed} of ${data.total} KYC documents done`;
};

export default function QuickActions({ canViewTasks }) {
  const { data } = useDocuments();
  const missing = data?.required && !data.allComplete;

  const actions = [
    { label: "Upload Documents", text: documentsText(data), icon: CloudUpload, to: "/seller/documents", highlight: missing },
    canViewTasks && { label: "Explore Services", text: "View your services", icon: Package, to: "/seller/tasks" },
    canViewTasks && { label: "Track Tasks", text: "Follow your progress", icon: CalendarDays, blue: true, to: "/seller/tasks" },
    { label: "Get Support", text: "Contact our team", icon: Headset, href: `mailto:${SUPPORT_EMAIL}` },
  ].filter(Boolean);

  return (
    <DashboardCard compact title="Quick Actions" icon={Zap} iconClassName="fill-[#f5b82e] text-[#e09a10]">
      <div className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
        {actions.map(({ label, text, icon: Icon, blue, highlight, to, href }) => {
          const Tag = to ? Link : "a";
          return (
            <Tag
              key={label}
              {...(to ? { to } : { href })}
              className={`flex min-w-0 items-center gap-3 rounded-xl border px-4 py-2 transition hover:border-[#3fa535] hover:bg-hover focus-visible:outline-2 focus-visible:outline-[#3fa535] ${highlight ? "border-amber-400 bg-amber-50 dark:bg-[#33240f]" : "border-line bg-[#f7fafd] dark:bg-field"}`}
            >
              <Icon size={26} strokeWidth={1.8} className={`shrink-0 ${blue ? "text-[#0b62c4] dark:text-blue-300" : "text-[#14702a] dark:text-green-400"}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-ink">{label}</span>
                <span className="block text-xs text-muted">{text}</span>
              </span>
              <ArrowRight size={16} className="shrink-0 text-ink" aria-hidden="true" />
            </Tag>
          );
        })}
      </div>
    </DashboardCard>
  );
}
