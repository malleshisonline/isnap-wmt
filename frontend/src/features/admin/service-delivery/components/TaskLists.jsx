import { dueLabel, PRIORITIES, repeatLabel } from "../../master-data/task-templates/schemas/taskSchema";
import { count, dayLabel, TASK_STATUSES } from "../schemas/deliverySchema";

const Badge = ({ label, className }) => (
  <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${className}`}>{label}</span>
);

function Row({ title, details, children }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
      <div className="min-w-40 flex-1">
        <p className="break-words font-medium text-ink">{title}</p>
        <p className="mt-1 text-xs text-muted">{details.filter(Boolean).join(" · ")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </li>
  );
}

const list = "mt-3 divide-y divide-line rounded-lg border border-line";

// scheduleAction: extra content for each repeating task that exists
// Used for the preview and for tasks that exist. Only existing tasks have a status worth showing.
export default function TaskLists({ tasks, schedules, showStatus, scheduleAction }) {
  return (
    <div className="space-y-6">
      {tasks.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-ink">{count(tasks.length, "task")}</h3>
          <ul className={list}>
            {tasks.map((task) => (
              <Row key={task.key} title={task.title} details={[task.marketplace ?? "Whole service", `Due ${dayLabel(task.dueDate)}`]}>
                <Badge {...PRIORITIES[task.priority]} />
                {showStatus && <Badge {...TASK_STATUSES[task.status]} />}
              </Row>
            ))}
          </ul>
        </section>
      )}
      {schedules.length > 0 && (
        <section>
          <h3 className="text-sm font-semibold text-ink">{count(schedules.length, "repeating task")}</h3>
          <ul className={list}>
            {schedules.map((schedule) => (
              <Row
                key={schedule.key}
                title={schedule.title}
                details={[
                  schedule.marketplace ?? "Whole service",
                  repeatLabel(schedule),
                  dueLabel(schedule),
                  schedule.nextDate ? `Next on ${dayLabel(schedule.nextDate)}` : "Ended",
                  schedule.endDate && `Until ${dayLabel(schedule.endDate)}`,
                ]}
              >
                <Badge {...PRIORITIES[schedule.priority]} />
                {scheduleAction?.(schedule)}
              </Row>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
