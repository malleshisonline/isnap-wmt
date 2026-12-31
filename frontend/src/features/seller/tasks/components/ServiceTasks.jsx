import { ArrowRight, Calendar } from "lucide-react";
import { useState } from "react";
import Pagination from "../../../../components/ui/Pagination";
import ProgressBar from "../../../../components/ui/ProgressBar";
import { errorMessage } from "../../../../lib/errorMessage";
import { useServiceTasks } from "../hooks/useSellerTasks";
import { SELLER_TASK_STATUSES } from "../schemas/sellerTaskStatus";
import MarketplaceName from "./MarketplaceName";
import StatusPill from "./StatusPill";
import Loading from "../../../../components/ui/Loading";

const PREVIEW = 3;
const PAGE_SIZE = 10;
const columns = "md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_7rem_minmax(0,1.2fr)] md:items-center md:gap-4";

const day = (value, timeZone) =>
  new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone });

function TaskRow({ task }) {
  return (
    <li className={`space-y-2 px-3 py-3 text-xs text-ink md:space-y-0 md:py-1 ${columns}`}>
      <p className="flex items-center gap-4 text-sm md:text-xs">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-[#268b1a]" />
        <span className="min-w-0 break-words">{task.title}</span>
      </p>
      <div>{task.marketplace ? <MarketplaceName {...task.marketplace} /> : <span className="text-muted">Whole service</span>}</div>
      <p className="flex items-center gap-2">
        <Calendar size={14} aria-hidden="true" className="shrink-0 text-muted" />
        {/* Due dates are plain days stored as UTC midnight; completion is a moment in time */}
        {task.completedAt ? `Completed ${day(task.completedAt, "Asia/Kolkata")}` : `Due ${day(task.dueDate, "UTC")}`}
      </p>
      <p><StatusPill {...SELLER_TASK_STATUSES[task.status]} /></p>
      <ProgressBar value={task.progress} label={`${task.title} progress`} />
    </li>
  );
}

// The first few tasks, then all of them in pages. filter: { status, page }, status "" = all
export default function ServiceTasks({ service, filter, onPage }) {
  const { id, total, counts } = service;
  const { status, page } = filter;
  const [showAll, setShowAll] = useState(false);
  const { data, isPending, error, refetch } = useServiceTasks(id, { status, page, limit: showAll ? PAGE_SIZE : PREVIEW });
  const matching = status ? counts[status] : total;
  const toggleAll = () => {
    setShowAll(!showAll);
    onPage(1);
  };

  return (
    <div>
      {isPending && <Loading label="Loading tasks..." />}
      {error && (
        <div role="alert" className="text-sm">
          <p className="text-red-600">{errorMessage(error, "Couldn't load the tasks.")}</p>
          <button type="button" onClick={() => refetch()} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-5 text-ink">Try again</button>
        </div>
      )}
      {data && !error && (
        <div>
          <div aria-hidden="true" className={`hidden rounded-md bg-thead px-3 py-1.5 text-xs font-semibold text-ink ${columns}`}>
            {["Task", "Marketplace", "Due Date", "Status", "Progress"].map((heading) => <span key={heading}>{heading}</span>)}
          </div>
          <ul className="divide-y divide-line border-b border-line">
            {data.tasks.map((task) => <TaskRow key={task.id} task={task} />)}
          </ul>
          {matching > PREVIEW && (
            <button type="button" onClick={toggleAll} className="inline-flex h-11 cursor-pointer items-center gap-2 text-xs sm:h-8 font-semibold text-[#268b1a] dark:text-green-300">
              {showAll ? "Show fewer tasks" : <>Show all {matching} tasks <ArrowRight size={16} aria-hidden="true" /></>}
            </button>
          )}
          {showAll && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={onPage} />}
        </div>
      )}
    </div>
  );
}
