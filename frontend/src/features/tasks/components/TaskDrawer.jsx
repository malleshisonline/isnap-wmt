import { Calendar, CircleCheck, ClipboardList, Gauge, Phone, Store, UserPlus, UserRound, Wrench } from "lucide-react";
import { useState } from "react";
import Avatar from "../../../components/ui/Avatar";
import Drawer from "../../../components/ui/Drawer";
import ProgressBar from "../../../components/ui/ProgressBar";
import { errorMessage } from "../../../lib/errorMessage";
import { PRIORITIES } from "../../admin/master-data/task-templates/schemas/taskSchema";
import { dayLabel, marketplaceLabel, TASK_STATUSES } from "../../admin/service-delivery/schemas/deliverySchema";
import { useTask } from "../hooks/useTasks";
import { momentLabel } from "../schemas/tasksSchema";
import Badge from "./Badge";
import TaskActions, { ProgressForm } from "./TaskActions";
import TaskDocuments from "./TaskDocuments";
import { Activities, AssignmentHistory } from "./TaskHistory";
import TaskProducts from "./TaskProducts";
import TaskSteps from "./TaskSteps";
import Loading from "../../../components/ui/Loading";

const ignore = () => {};

const withImage = (src, label, logo) => (
  <span className="flex items-center gap-2">
    {src && <Avatar src={src} name="" size={28} logo={logo} />}
    <span className="min-w-0 break-words">{label}</span>
  </span>
);

function Facts({ task }) {
  const { contact, assignee } = task;
  const facts = [
    [UserRound, "Seller", task.seller],
    [Wrench, "Service", task.service],
    [Store, "Marketplace", task.marketplace
      ? withImage(task.marketplaceLogoUrl, marketplaceLabel({ name: task.marketplace, skuCount: task.skuCount }), true)
      : "Whole service"],
    [Calendar, "Deadline", <span key="due" className={task.isOverdue ? "font-medium text-red-700" : ""}>{dayLabel(task.dueDate)}</span>],
    [Phone, "Seller's mobile number", contact.mobileNumber],
    [Phone, "Contact person", [contact.spocName, contact.spocMobileNumber].filter(Boolean).join(", ")],
    [UserRound, "Assigned to", assignee && withImage(assignee.photoUrl, `${assignee.name}${assignee.active ? "" : " (account not active)"}`)],
    [Gauge, "Progress", <ProgressBar key="progress" value={task.progress} />],
    ...(task.addedBy ? [[UserPlus, "Added by", task.addedBy]] : []),
    ...(task.completedAt ? [[CircleCheck, "Completed on", momentLabel(task.completedAt)]] : []),
  ];
  return (
    <dl className="grid gap-4 rounded-lg border border-line bg-field p-4 text-sm sm:grid-cols-2">
      {facts.map(([Icon, label, value]) => (
        <div key={label} className="flex gap-3">
          <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
          <div className="min-w-0 flex-1">
            <dt className="text-xs text-muted">{label}</dt>
            <dd className="mt-1 break-words text-ink">{value || "-"}</dd>
          </div>
        </div>
      ))}
    </dl>
  );
}

export default function TaskDrawer({ id, onClose }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const { data: task, isPending, error } = useTask(id);

  return (
    <Drawer
      title={task?.title ?? "Task"}
      icon={ClipboardList}
      subtitle={task && `${task.service} · ${task.marketplace ?? "Whole service"}`}
      badge={task && <Badge {...TASK_STATUSES[task.status]} />}
      footer={task && !error && <TaskActions task={task} onDialog={setDialogOpen} onLeave={onClose} />}
      onClose={dialogOpen ? ignore : onClose}
    >
      {isPending && <Loading />}
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't load this task.")}</p>}
      {task && !error && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            <Badge {...PRIORITIES[task.priority]} label={`${PRIORITIES[task.priority].label} priority`} />
            {task.isOverdue && <Badge label="Overdue" className="bg-red-50 text-red-700" />}
          </div>
          <TaskSteps status={task.status} />
          <Facts task={task} />
          <ProgressForm key={task.progress} task={task} />
          {task.instructions && (
            <section>
              <h3 className="text-sm font-semibold text-ink">Instructions</h3>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink">{task.instructions}</p>
            </section>
          )}
          <TaskDocuments task={task} />
          <TaskProducts task={task} />
          <AssignmentHistory assignments={task.assignments} />
          <Activities task={task} />
        </div>
      )}
    </Drawer>
  );
}
