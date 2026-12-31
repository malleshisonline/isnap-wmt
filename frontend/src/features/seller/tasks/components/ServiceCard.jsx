import { ChevronDown, Handshake, Info, ListTodo, MonitorPlay, Package, Store } from "lucide-react";
import { useId, useState } from "react";
import ProgressBar from "../../../../components/ui/ProgressBar";
import { SELLER_TASK_STATUSES, serviceStatus } from "../schemas/sellerTaskStatus";
import MarketplaceName from "./MarketplaceName";
import ServiceTasks from "./ServiceTasks";
import StatusPill from "./StatusPill";

// By service code. A service added later in master data gets the plain icon.
const ICONS = {
  BRAND_LAUNCH: [Store, "bg-green-100 text-green-700"],
  CATALOGUE_LIVE: [MonitorPlay, "bg-blue-50 text-blue-700"],
  KEY_ACCOUNT_MGMT: [Handshake, "bg-violet-100 text-violet-700"],
};

export default function ServiceCard({ service, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const { code, name, marketplaces, total, counts, progress } = service;
  const [Icon, iconStyle] = ICONS[code] ?? [Package, "bg-green-100 text-green-700"];

  return (
    <section className="gap-5 rounded-xl border border-line bg-surface p-4 shadow-sm sm:flex">
      <span className={`mb-3 grid size-14 shrink-0 place-items-center rounded-2xl sm:mb-0 sm:size-20 ${iconStyle}`}>
        <Icon size={36} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <h2 className="min-w-0 break-words text-lg font-bold text-ink">{name}</h2>
          <StatusPill {...serviceStatus(service)} />
        </div>
        {marketplaces.length > 0 && (
          <ul aria-label="Marketplaces" className="flex flex-wrap gap-2">
            {marketplaces.map((marketplace) => (
              <li key={marketplace.name} className="rounded-lg border border-line bg-field px-2.5 py-1 text-xs text-ink">
                <MarketplaceName {...marketplace} />
              </li>
            ))}
          </ul>
        )}
        {total === 0 ? (
          <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
            <Info size={18} aria-hidden="true" className="mt-px shrink-0" />
            Our team is planning this work. Tasks will appear here soon.
          </p>
        ) : (
          <>
            <div className="space-y-2 text-sm text-ink">
              <p className="font-semibold">{counts.COMPLETED} of {total} {total === 1 ? "task" : "tasks"} completed</p>
              <ProgressBar value={progress} label={`${name} progress`} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!open && Object.entries(SELLER_TASK_STATUSES).filter(([status]) => counts[status] > 0).map(([status, { label, className }]) => (
                <span key={status} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium ${className}`}>
                  <ListTodo size={16} aria-hidden="true" /> {counts[status]} {label}
                </span>
              ))}
              <button
                type="button"
                aria-expanded={open}
                aria-controls={listId}
                aria-label={`${open ? "Hide" : "View"} tasks for ${name}`}
                onClick={() => setOpen(!open)}
                className="ml-auto inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-sm font-medium text-ink"
              >
                {open ? "Hide tasks" : "View tasks"}
                <ChevronDown size={16} aria-hidden="true" className={open ? "rotate-180" : ""} />
              </button>
            </div>
            <div id={listId} hidden={!open}>{open && <ServiceTasks service={service} />}</div>
          </>
        )}
      </div>
    </section>
  );
}
