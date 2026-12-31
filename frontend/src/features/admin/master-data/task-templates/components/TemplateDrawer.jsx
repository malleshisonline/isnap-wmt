import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import Drawer from "../../../../../components/ui/Drawer";
import { errorMessage } from "../../../../../lib/errorMessage";
import { toast } from "../../../../../lib/toast";
import DeleteDialog from "../../catalogue-shared/DeleteDialog";
import { useDeleteTask, useTaskStatus, useTaskTemplate } from "../hooks/useTaskTemplates";
import { dueLabel, PRIORITIES, repeatLabel, scopeLabel } from "../schemas/taskSchema";
import TaskForm from "./TaskForm";
import Loading from "../../../../../components/ui/Loading";

function TaskCard({ task, canEdit, onEdit, onDelete }) {
  const status = useTaskStatus();
  const active = task.status === "ACTIVE";
  const priority = PRIORITIES[task.priority];

  const toggle = () =>
    status.mutate({ taskId: task.id, status: active ? "INACTIVE" : "ACTIVE" }, {
      onSuccess: () => toast.success(`"${task.title}" is now ${active ? "inactive" : "active"}.`),
    });

  return (
    <article className="rounded-lg border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-sm font-semibold text-ink">{task.title}</h3>
          <p className="mt-1 text-xs text-muted">
            {[scopeLabel(task), repeatLabel(task), dueLabel(task)].join(" · ")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${priority.className}`}>{priority.label}</span>
          <button
            type="button"
            disabled={!canEdit || status.isPending}
            onClick={toggle}
            aria-label={`${task.title} is ${active ? "active" : "inactive"}. Change status`}
            className={`cursor-pointer rounded-full px-3 py-1 text-xs font-medium disabled:cursor-default ${active ? "bg-green-50 text-green-700" : "bg-field text-muted"}`}
          >
            {active ? "Active" : "Inactive"}
          </button>
          {canEdit && (
            <button type="button" aria-label={`Edit ${task.title}`} onClick={onEdit} className="cursor-pointer rounded-md border border-line bg-field px-3 py-1 text-sm text-ink">
              Edit
            </button>
          )}
          {onDelete && (
            <button type="button" aria-label={`Delete ${task.title}`} onClick={onDelete} className="cursor-pointer rounded-md bg-red-50 p-2 text-red-500 dark:bg-red-950/40">
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
      {task.instructions && <p className="mt-3 whitespace-pre-line break-words text-sm text-muted">{task.instructions}</p>}
      {status.error && <p role="alert" className="mt-2 text-sm text-red-600">{errorMessage(status.error)}</p>}
    </article>
  );
}

function TemplateTasks({ service, canEdit, canDelete }) {
  const [editing, setEditing] = useState(null); // task id, "new" or null
  const [deleting, setDeleting] = useState(null);
  const remove = useDeleteTask();
  const nextOrder = Math.max(0, ...service.tasks.map((task) => task.sortOrder)) + 1;

  const form = (task) => (
    <TaskForm
      key={task?.id ?? "new"}
      service={service}
      task={task}
      nextOrder={nextOrder}
      onCancel={() => setEditing(null)}
      onSaved={() => { setEditing(null); toast.success("Task saved in the template."); }}
    />
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        These tasks are created when a manager generates tasks for a seller who bought this service.
        Changes here never affect tasks that already exist.
      </p>
      {service.tasks.length === 0 && editing !== "new" && (
        <p className="rounded-lg border border-line p-6 text-center text-sm text-muted">No tasks in this template yet.</p>
      )}
      {service.tasks.map((task) => editing === task.id
        ? form(task)
        : (
          <TaskCard
            key={task.id}
            task={task}
            canEdit={canEdit}
            onEdit={() => setEditing(task.id)}
            onDelete={canDelete ? () => setDeleting(task) : undefined}
          />
        ))}

      {deleting && (
        <DeleteDialog
          noun="task"
          name={`"${deleting.title}"`}
          mutation={remove}
          target={deleting.id}
          onClose={() => setDeleting(null)}
        />
      )}
      {editing === "new" && form()}
      {canEdit && editing === null && (
        <button type="button" onClick={() => setEditing("new")} className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#268b1a]">
          <Plus size={16} /> Add task
        </button>
      )}
    </div>
  );
}

export default function TemplateDrawer({ serviceId, canEdit, canDelete, onClose }) {
  const { data: service, isPending, error } = useTaskTemplate(serviceId);

  return (
    <Drawer title={service ? `Task template: ${service.name}` : "Task template"} onClose={onClose}>
      {isPending && <Loading />}
      {error && !service && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't load the template.")}</p>}
      {service && <TemplateTasks service={service} canEdit={canEdit} canDelete={canDelete} />}
    </Drawer>
  );
}
