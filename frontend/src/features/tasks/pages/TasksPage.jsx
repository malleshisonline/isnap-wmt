import { Plus } from "lucide-react";
import { useState } from "react";
import PageHeader from "../../../components/ui/PageHeader";
import Pagination from "../../../components/ui/Pagination";
import { errorMessage } from "../../../lib/errorMessage";
import { PRIORITIES } from "../../admin/master-data/task-templates/schemas/taskSchema";
import { count, dayLabel, TASK_STATUSES } from "../../admin/service-delivery/schemas/deliverySchema";
import { useBasePath } from "../../auth/hooks/useBasePath";
import { usePermissions } from "../../auth/hooks/usePermissions";
import AssignDialog from "../components/AssignDialog";
import Badge from "../components/Badge";
import TaskDrawer from "../components/TaskDrawer";
import { useTasks } from "../hooks/useTasks";
import { isFinished } from "../schemas/tasksSchema";
import Loading from "../../../components/ui/Loading";

const LIMIT = 20;
const cell = "px-4 py-4 text-center text-sm text-muted";
const heading = "px-4 py-4 text-center text-xs font-semibold text-ink";

// Employees never see unassigned, rejected or cancelled tasks: those belong to nobody
const OWN_VIEWS = ["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "OVERDUE", "COMPLETED"];
const ALL_VIEWS = ["UNASSIGNED", "ASSIGNED", "ACCEPTED", "IN_PROGRESS", "OVERDUE", "REJECTED", "COMPLETED", "CANCELLED"];

const viewLabel = (view) => (view === "OVERDUE" ? "Overdue" : TASK_STATUSES[view].label);

export default function TasksPage() {
  const base = useBasePath();
  const { can, scopeOf } = usePermissions();
  const ownOnly = scopeOf("tasks.view") === "OWN";
  const canAssign = can("tasks.assign") && !ownOnly;

  const [filters, setFilters] = useState({ search: "", view: "", mine: false, page: 1 });
  const [selectedIds, setSelectedIds] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const { data, isPending, error } = useTasks({ ...filters, limit: LIMIT });
  const tasks = data?.tasks ?? [];
  const counts = data?.counts ?? {};

  // Only tasks on the screen can be selected, so nobody assigns something they don't see
  const selectable = tasks.filter((task) => !isFinished(task));
  const selected = selectable.filter((task) => selectedIds.includes(task.id));
  const oneDepartment = new Set(selected.map((task) => task.department.id)).size <= 1;

  const change = (next) => {
    setFilters({ ...filters, page: 1, ...next });
    setSelectedIds([]);
  };
  const toggle = (id) =>
    setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((other) => other !== id) : [...selectedIds, id]);

  const columns = 6 + (canAssign ? 1 : 0) + (ownOnly ? 0 : 1);
  const filtered = filters.search || filters.view || filters.mine;

  return (
    <div className="space-y-5">
      <PageHeader
        title={ownOnly ? "My Tasks" : "Tasks"}
        {...(can("tasks.create") && { actionLabel: "Add Task", actionTo: `${base}/tasks/add-task`, actionIcon: Plus })}
      />

      <div className="space-y-4 rounded-xl border border-line bg-surface p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <input
            type="search"
            aria-label="Search tasks"
            placeholder={ownOnly ? "Search by task, seller or service" : "Search by task, seller, service or employee"}
            value={filters.search}
            onChange={(e) => change({ search: e.target.value })}
            className="h-12 w-full max-w-lg flex-1 rounded-lg border border-line bg-field px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-[#3fa535]"
          />
          {!ownOnly && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={filters.mine} onChange={(e) => change({ mine: e.target.checked })} className="size-4 accent-[#3fa535]" />
              Assigned to me
            </label>
          )}
        </div>
        <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
          {["", ...(ownOnly ? OWN_VIEWS : ALL_VIEWS)].map((view) => (
            <button
              key={view}
              type="button"
              aria-pressed={filters.view === view}
              onClick={() => change({ view })}
              className={`h-11 cursor-pointer rounded-md border px-4 text-sm ${filters.view === view ? "border-[#3fa535] bg-green-50 font-medium text-green-700" : "border-line bg-field text-ink"}`}
            >
              {view ? `${viewLabel(view)} (${counts[view] ?? 0})` : "All"}
            </button>
          ))}
        </div>
      </div>

      {canAssign && selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-surface p-4 text-sm text-ink shadow-sm">
          <span role="status">{count(selected.length, "task")} selected</span>
          <button type="button" disabled={!oneDepartment} onClick={() => setAssigning(true)} className="h-11 cursor-pointer rounded-md bg-[#2fb81b] px-5 text-white disabled:cursor-not-allowed disabled:opacity-60">
            Assign selected
          </button>
          <button type="button" onClick={() => setSelectedIds([])} className="h-11 cursor-pointer rounded-md border border-line bg-field px-5">Clear</button>
          {!oneDepartment && <span className="text-muted">Choose tasks from one department at a time.</span>}
        </div>
      )}

      {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-600">{errorMessage(error, "Couldn't load tasks.")}</p>}

      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead className="bg-thead">
              <tr>
                {canAssign && (
                  <th scope="col" className={heading}>
                    <input
                      type="checkbox"
                      aria-label="Select all tasks on this page"
                      disabled={selectable.length === 0}
                      checked={selectable.length > 0 && selected.length === selectable.length}
                      onChange={(e) => setSelectedIds(e.target.checked ? selectable.map((task) => task.id) : [])}
                      className="size-4 cursor-pointer accent-[#3fa535]"
                    />
                  </th>
                )}
                {["Task", "Seller", "Priority", "Deadline", ...(ownOnly ? [] : ["Assigned to"]), "Status", "Action"].map((h) => (
                  <th key={h} scope="col" className={heading}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {isPending && <tr><td colSpan={columns} className="p-10 text-center text-muted"><Loading /></td></tr>}
              {!isPending && !error && tasks.length === 0 && (
                <tr><td colSpan={columns} className="p-10 text-center text-muted">
                  {filtered ? "No task matches these filters." : ownOnly ? "You have no tasks yet." : "No tasks yet. Generate them from Purchased Services."}
                </td></tr>
              )}
              {tasks.map((task) => (
                <tr key={task.id} className="border-t border-line">
                  {canAssign && (
                    <td className={cell}>
                      {!isFinished(task) && (
                        <input type="checkbox" aria-label={`Select ${task.title}`} checked={selectedIds.includes(task.id)} onChange={() => toggle(task.id)} className="size-4 cursor-pointer accent-[#3fa535]" />
                      )}
                    </td>
                  )}
                  <td className={cell}>
                    <span className="block font-medium text-ink">{task.title}</span>
                    <span className="mt-1 block text-xs">{task.service} · {task.marketplace ?? "Whole service"}</span>
                  </td>
                  <td className={cell}>{task.seller}</td>
                  <td className={cell}><Badge {...PRIORITIES[task.priority]} /></td>
                  <td className={cell}>
                    {dayLabel(task.dueDate)}
                    {task.isOverdue && <span className="mt-1 block text-xs font-medium text-red-700">Overdue</span>}
                  </td>
                  {!ownOnly && (
                    <td className={cell}>
                      {task.assignee?.name ?? "-"}
                      {task.assignee && !task.assignee.active && <span className="mt-1 block text-xs font-medium text-red-700">Account not active</span>}
                    </td>
                  )}
                  <td className={cell}>
                    <Badge {...TASK_STATUSES[task.status]} />
                    {task.status === "IN_PROGRESS" && <span className="mt-1 block text-xs">{task.progress}%</span>}
                  </td>
                  <td className={cell}>
                    <button type="button" aria-label={`Open ${task.title} for ${task.seller}`} onClick={() => setOpenId(task.id)} className="h-11 cursor-pointer rounded-md border border-line bg-field px-4 text-sm text-ink">
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={filters.page} totalPages={data?.pagination?.totalPages ?? 1} onChange={(page) => change({ page })} />
      </section>

      {openId && <TaskDrawer key={openId} id={openId} onClose={() => setOpenId(null)} />}
      {assigning && selected.length > 0 && (
        <AssignDialog tasks={selected} onClose={() => setAssigning(false)} onAssigned={() => setSelectedIds([])} />
      )}
    </div>
  );
}
