import { Check } from "lucide-react";
import { TASK_STATUSES } from "../../admin/service-delivery/schemas/deliverySchema";

const STEPS = ["ASSIGNED", "ACCEPTED", "IN_PROGRESS", "COMPLETED"];

// How far the task is. Unassigned, rejected and cancelled tasks are not on this path.
export default function TaskSteps({ status }) {
  const current = STEPS.indexOf(status);
  if (current < 0) return null;
  return (
    <ol aria-label="Task status" className="grid grid-cols-4">
      {STEPS.map((step, index) => {
        const reached = index <= current;
        const done = index < current || status === "COMPLETED";
        return (
          <li key={step} aria-current={index === current ? "step" : undefined} className="relative flex flex-col items-center gap-2 text-center">
            {index > 0 && (
              <span aria-hidden="true" className={`absolute right-1/2 top-3.5 h-0.5 w-full ${reached ? "bg-[#2fb81b]" : "bg-line"}`} />
            )}
            <span className={`relative z-10 grid size-7 place-items-center rounded-full border-2 text-xs font-semibold ${done ? "border-[#2fb81b] bg-[#2fb81b] text-white" : reached ? "border-[#2fb81b] bg-surface text-ink" : "border-line bg-surface text-muted"}`}>
              {done ? <Check size={14} aria-hidden="true" /> : index + 1}
            </span>
            <span className={`text-xs ${index === current ? "font-semibold text-ink" : "text-muted"}`}>
              {TASK_STATUSES[step].label}
              {done && <span className="sr-only"> (done)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
