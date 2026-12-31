import { ArrowRight, Calendar } from "lucide-react";
import { useState } from "react";
import Pagination from "../../../../components/ui/Pagination";
import ProgressBar from "../../../../components/ui/ProgressBar";
import { errorMessage } from "../../../../lib/errorMessage";
import { useServiceTasks } from "../hooks/useSellerTasks";
import { SELLER_TASK_STATUSES } from "../schemas/sellerTaskStatus";
import MarketplaceName from "./MarketplaceName";
import StatusPill from "./StatusPill";

const PREVIEW = 3;
const PAGE_SIZE = 10;
const columns = "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_7rem_minmax(0,1.2fr)] md:items-center md:gap-4";

const day = (value, timeZone) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone });

function TaskRow({ task }) {
  return (
    <li className={`space-y-2 px-3 py-3 text-sm text-ink md:space-y-0 ${columns}`}>
      <p className="break-words font-medium">{task.title}</p>
      <p>{task.marketplace ? <MarketplaceName {...task.marketplace} /> : <span className="text-muted">Whole service</span>}</p>
      <p className="flex items-center gap-2">
        <Calendar size={16} aria-hidden="true" className="shrink-0 text-muted" />
        {/* Due dates are plain days stored as UTC midnight; completion is a moment in time */}
        {task.completedAt ? `Completed ${day(task.completedAt, "Asia/Kolkata")}` : `Due ${day(task.dueDate, "UTC")}`}
      </p>
      <p><StatusPill {...SELLER_TASK_STATUSES[task.status]} /></p>
      <ProgressBar value={task.progress} label={`${task.title} progress`} />
    </li>
  );
}

// The first few tasks, then all of them in pages
export default function ServiceTasks({ service }) {
  const { id, total, counts } = service;
  const [status, setStatus] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isPending, error, refetch } = useServiceTasks(id, { status, page, limit: showAll ? PAGE_SIZE : PREVIEW });

  const filters = [
    ["", "All", total],
    ...Object.entries(SELLER_TASK_STATUSES).map(([key, { label }]) => [key, label, counts[key]]).filter(([, , count]) => count > 0),
  ];
  const matching = status ? counts[status] : total;
  const choose = (next) => {
    setStatus(next);
    setPage(1);
  };
  const toggleAll = () => {
    setShowAll(!showAll);
    setPage(1);
  };

  return (
    <div className="space-y-3">
      <div role="group" aria-label="Filter tasks by status" className="flex flex-wrap gap-2">
        {filters.map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            aria-pressed={status === key}
            onClick={() => choose(key)}
            className={`h-11 cursor-pointer rounded-full px-5 text-sm ${status === key ? "bg-[#268b1a] font-semibold text-white" : "bg-field text-ink"}`}
          >
            {label} {count}
          </button>
        ))}
      </div>

      {isPending && <p role="status" className="text-sm text-muted">Loading tasks...</p>}
      {error && (
        <div role="alert" className="text-sm">
          <p className="text-red-600">{errorMessage(error, "Couldn't load the tasks.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {data && !error && (
        <div>
          <div aria-hidden="true" className={`hidden rounded-md bg-thead px-3 py-2 text-xs font-semibold text-ink ${columns}`}>
            {["Task", "Marketplace", "Due date", "Status", "Progress"].map((heading) => <span key={heading}>{heading}</span>)}
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {data.tasks.map((task) => <TaskRow key={task.id} task={task} />)}
          </ul>
          {matching > PREVIEW && (
            <button type="button" onClick={toggleAll} className="mt-1 inline-flex h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-[#268b1a] dark:text-green-300">
              {showAll ? "Show fewer tasks" : <>Show all {matching} tasks <ArrowRight size={16} aria-hidden="true" /></>}
            </button>
          )}
          {showAll && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
        </div>
      )}
    </div>
  );
}
