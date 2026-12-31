import { ArrowRight, ChevronDown, ChevronUp, Handshake, Info, Laptop, List, MonitorPlay, Package, Play, Store } from "lucide-react";
import { useId, useState } from "react";
import ProgressBar from "../../../../components/ui/ProgressBar";
import { SELLER_TASK_STATUSES, serviceStatus } from "../schemas/sellerTaskStatus";
import MarketplaceName from "./MarketplaceName";
import ServiceTasks from "./ServiceTasks";
import StatusPill from "./StatusPill";

// By service code. A service added later in master data gets the plain icon.
const ICONS = {
  BRAND_LAUNCH: [Store, "border-green-100 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-300"],
  CATALOGUE_LIVE: [MonitorPlay, "border-blue-100 bg-blue-50 text-blue-600 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-300"],
  KEY_ACCOUNT_MGMT: [Handshake, "border-violet-100 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950 dark:text-violet-300"],
};
const OTHER = [Package, ICONS.BRAND_LAUNCH[1]];

const tasksLabel = (count) => (count === 1 ? "task" : "tasks");

function Upcoming({ name }) {
  return (
    <div className="flex items-stretch gap-2.5">
      <span aria-hidden="true" className="relative hidden w-16 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-500 sm:grid dark:bg-blue-950/50">
        <Laptop size={34} strokeWidth={1.25} />
        <Play size={10} className="absolute mb-2" />
      </span>
      <p className="flex flex-1 items-center gap-2.5 rounded-lg bg-blue-50 px-4 py-2 text-sm text-ink dark:bg-blue-950/50">
        <Info size={18} aria-hidden="true" className="shrink-0 text-blue-600 dark:text-blue-300" />
        Our team is preparing your {name} work. Tasks will appear here soon.
      </p>
    </div>
  );
}

// How many tasks wait in each status, shown while the list is hidden
function TaskCounts({ counts }) {
  return Object.entries(SELLER_TASK_STATUSES).filter(([status]) => counts[status] > 0).map(([status, { label }]) => (
    <span
      key={status}
      className={`inline-flex h-7 items-center gap-2 rounded-lg px-3 text-xs font-semibold ${
        status === "DELAYED"
          ? "bg-red-50 text-red-700"
          : "bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"}`}
    >
      <List size={16} aria-hidden="true" /> {counts[status]} {label.toLowerCase()} {tasksLabel(counts[status])}
    </span>
  ));
}

function StatusFilters({ total, counts, value, onChange }) {
  const filters = [
    ["", "All", total],
    ...Object.entries(SELLER_TASK_STATUSES).map(([key, { label }]) => [key, label, counts[key]]).filter(([, , count]) => count > 0),
  ];
  return (
    <div role="group" aria-label="Filter tasks by status" className="flex flex-wrap gap-2">
      {filters.map(([key, label, count]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`h-11 cursor-pointer rounded-full px-4 text-xs font-medium sm:h-7 ${value === key ? "bg-[#268b1a] text-white" : "bg-field text-ink"}`}
        >
          {label} {count}
        </button>
      ))}
    </div>
  );
}

export default function ServiceCard({ service, defaultOpen }) {
  const { code, name, marketplaces, total, counts, progress } = service;
  const [open, setOpen] = useState(defaultOpen || service.total === 0); // "coming soon" is short, so it starts visible
  const [filter, setFilter] = useState({ status: "", page: 1 });
  const detailsId = useId();
  const [Icon, iconStyle] = ICONS[code] ?? OTHER;
  const hasTasks = total > 0;
  const toggle = () => setOpen(!open);
  const Chevron = open ? ChevronUp : ChevronDown;

  return (
    <section className="gap-4 rounded-xl border border-line bg-surface px-3 py-1.5 shadow-sm sm:flex [@media(min-height:800px)]:py-3.5">
      <span className={`mb-3 grid size-14 shrink-0 place-items-center rounded-2xl border sm:mb-0 sm:size-18 ${iconStyle}`}>
        <Icon size={40} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1 [@media(min-height:800px)]:space-y-2">
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 break-words text-lg font-bold leading-6 text-ink">{name}</h2>
          <div className="flex shrink-0 items-center gap-1">
            <StatusPill {...serviceStatus(service)} />
            <button
              type="button"
              aria-expanded={open}
              aria-controls={detailsId}
              aria-label={`${open ? "Hide" : "Show"} details of ${name}`}
              onClick={toggle}
              className="grid size-11 cursor-pointer place-items-center rounded-full text-ink hover:bg-field sm:size-7"
            >
              <Chevron size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
        {marketplaces.length > 0 && (
          <ul aria-label="Marketplaces" className="flex flex-wrap gap-1 2xl:gap-2">
            {marketplaces.map((marketplace) => (
              <li key={marketplace.name} className="rounded-lg border border-line bg-field px-1.5 text-xs 2xl:px-2.5 2xl:py-0.5 text-ink">
                <MarketplaceName {...marketplace} />
              </li>
            ))}
          </ul>
        )}
        {hasTasks && (
          <>
            <div className="text-xs text-ink">
              <p className="text-sm font-semibold leading-5">{counts.COMPLETED} of {total} {tasksLabel(total)} completed</p>
              <ProgressBar value={progress} label={`${name} progress`} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {open
                ? <StatusFilters total={total} counts={counts} value={filter.status} onChange={(status) => setFilter({ status, page: 1 })} />
                : <TaskCounts counts={counts} />}
              <button
                type="button"
                aria-expanded={open}
                aria-controls={detailsId}
                aria-label={`${open ? "Hide" : "View"} tasks for ${name}`}
                onClick={toggle}
                className="ml-auto inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-field sm:h-7"
              >
                {open ? <>Hide tasks <ChevronUp size={14} aria-hidden="true" /></> : <>View tasks <ArrowRight size={14} aria-hidden="true" /></>}
              </button>
            </div>
          </>
        )}
        <div id={detailsId} hidden={!open}>
          {open && (hasTasks
            ? <ServiceTasks service={service} filter={filter} onPage={(page) => setFilter({ ...filter, page })} />
            : <Upcoming name={name} />)}
        </div>
      </div>
    </section>
  );
}
