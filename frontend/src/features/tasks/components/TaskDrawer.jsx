import { useState } from "react";
import Drawer from "../../../components/ui/Drawer";
import { errorMessage } from "../../../lib/errorMessage";
import { PRIORITIES } from "../../admin/master-data/task-templates/schemas/taskSchema";
import { dayLabel, marketplaceLabel, TASK_STATUSES } from "../../admin/service-delivery/schemas/deliverySchema";
import { useTask } from "../hooks/useTasks";
import { momentLabel } from "../schemas/tasksSchema";
import Badge from "./Badge";
import TaskActions from "./TaskActions";
import { Activities, AssignmentHistory } from "./TaskHistory";

const ignore = () => {};

function Facts({ task }) {
  const { contact, assignee } = task;
  const facts = [
    ["Seller", task.seller],
    ["Service", task.service],
    ["Marketplace", task.marketplace ? marketplaceLabel({ name: task.marketplace, skuCount: task.skuCount }) : "Whole service"],
    ["Deadline", dayLabel(task.dueDate)],
    ["Seller's mobile number", contact.mobileNumber],
    ["Contact person", [contact.spocName, contact.spocMobileNumber].filter(Boolean).join(", ")],
    ["Assigned to", assignee && `${assignee.name}${assignee.active ? "" : " (account not active)"}`],
    ["Progress", `${task.progress}%`],
    ...(task.addedBy ? [["Added by", task.addedBy]] : []),
    ...(task.completedAt ? [["Completed on", momentLabel(task.completedAt)]] : []),
  ];
  return (
    <dl className="grid gap-4 rounded-lg bg-field p-4 text-sm sm:grid-cols-2">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="mt-1 break-words text-ink">{value || "-"}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function TaskDrawer({ id, onClose }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: task, isPending, error } = useTask(id);

  return (
    <Drawer title={task?.title ?? "Task"} onClose={dialogOpen ? ignore : onClose}>
      {isPending && <p className="text-sm text-muted">Loading...</p>}
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't load this task.")}</p>}
      {task && !error && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Badge {...TASK_STATUSES[task.status]} />
            <Badge {...PRIORITIES[task.priority]} label={`${PRIORITIES[task.priority].label} priority`} />
            {task.isOverdue && <Badge label="Overdue" className="bg-red-50 text-red-700" />}
          </div>
          <TaskActions task={task} onDialog={setDialogOpen} onLeave={onClose} />
          <Facts task={task} />
          {task.instructions && (
            <section>
              <h3 className="text-sm font-semibold text-ink">Instructions</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{task.instructions}</p>
            </section>
          )}
          <AssignmentHistory assignments={task.assignments} />
          <Activities task={task} />
        </div>
      )}
    </Drawer>
  );
}
