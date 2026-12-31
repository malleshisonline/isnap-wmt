import { CircleAlert, CircleCheck, Clock, SquareCheck } from "lucide-react";
import DashboardCard from "../../../dashboard/components/DashboardCard";
import { SELLER_TASK_STATUSES } from "../../tasks/schemas/sellerTaskStatus";
import CardState from "./CardState";

const RADIUS = 40;

function Donut({ rows, total }) {
  // Each part starts where the previous parts end. pathLength makes the circle `total` long.
  const parts = rows.map((row, i) => ({ ...row, start: rows.slice(0, i).reduce((sum, { count }) => sum + count, 0) }));
  return (
    <div className="relative size-28 shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={RADIUS} fill="none" stroke="var(--line)" strokeWidth="13" />
        {parts.filter(({ count }) => count > 0).map(({ status, color, count, start }) => (
          <circle
            key={status}
            cx="50" cy="50" r={RADIUS}
            fill="none" stroke={color} strokeWidth="13"
            pathLength={total}
            strokeDasharray={`${count} ${total - count}`}
            strokeDashoffset={-start}
          />
        ))}
      </svg>
      <p className="absolute inset-0 grid place-content-center text-center">
        <span className="text-2xl font-bold leading-none text-ink">{total}</span>
        <span className="mt-0.5 text-xs text-ink">Total</span>
      </p>
    </div>
  );
}

// The iSnap team does the tasks, so the text tells the seller what to expect, not what to do
const messageFor = ({ total, open, delayed }) => {
  if (total === 0) return { icon: Clock, title: "Coming soon", text: "Our team is planning your work. Tasks will appear here soon." };
  if (open === 0) return { icon: CircleCheck, title: "All done!", text: "Every task for your services is completed." };
  if (delayed > 0) {
    return { icon: CircleAlert, title: "Catching up", text: `${delayed} ${delayed === 1 ? "task is" : "tasks are"} delayed. Our team is working on it.`, late: true };
  }
  return { icon: CircleCheck, title: "Keep going!", text: `Our team is working on your ${open} pending ${open === 1 ? "task" : "tasks"}.` };
};

// counts: number of tasks for each seller status
export default function TasksOverview({ query, counts, open, className }) {
  const total = open + counts.COMPLETED;
  const rows = Object.entries(SELLER_TASK_STATUSES)
    .map(([status, { label, color }]) => ({ status, label, color, count: counts[status] }))
    .filter(({ status, count }) => status !== "DELAYED" || count > 0);
  const { icon: Icon, title, text, late } = messageFor({ total, open, delayed: counts.DELAYED });

  return (
    <DashboardCard compact title="Tasks Overview" icon={SquareCheck} viewAllTo="/seller/tasks" className={className}>
      <CardState query={query} name="your tasks">
        <div className="flex min-h-32 flex-col gap-4 sm:flex-row sm:items-stretch">
          <div className="flex flex-1 flex-wrap items-center justify-center gap-x-5 gap-y-4 2xl:gap-x-8">
            <Donut rows={rows} total={total} />
            <dl className="min-w-32 flex-1 space-y-1.5 text-sm text-ink">
              {rows.map(({ status, label, color, count }) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
                  <dt>{label}</dt>
                  <dd className="ml-auto font-bold">{count}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="grid place-items-center rounded-xl bg-[#e8f5e8] px-3 py-2 text-center sm:w-[34%] dark:bg-field">
            <div>
              <Icon size={28} className={`mx-auto ${late ? "text-red-700" : "text-[#268b1a] dark:text-green-400"}`} aria-hidden="true" />
              <p className={`mt-1 text-base font-bold leading-5 ${late ? "text-red-700" : "text-[#1f6f16] dark:text-green-300"}`}>{title}</p>
              <p className="mt-0.5 text-xs text-ink">{text}</p>
            </div>
          </div>
        </div>
      </CardState>
    </DashboardCard>
  );
}
