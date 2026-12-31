import { useState } from "react";
import { FormField, Input } from "../../../components/ui/FormField";
import { errorMessage } from "../../../lib/errorMessage";
import { toast } from "../../../lib/toast";
import { usePermissions } from "../../auth/hooks/usePermissions";
import { useTaskAction } from "../hooks/useTasks";
import { isFinished, isInHand } from "../schemas/tasksSchema";
import AssignDialog from "./AssignDialog";
import TextDialog from "./TextDialog";

const button = "h-12 cursor-pointer rounded-md px-5 text-sm disabled:cursor-wait disabled:opacity-60";
const primary = `${button} bg-[#2fb81b] text-white`;
const secondary = `${button} border border-line bg-field text-ink`;

const DIALOGS = {
  reject: {
    title: "Reject this task?", description: "It goes back to your manager, who will see your reason.",
    label: "Reason", required: true, confirmLabel: "Reject task", cancelLabel: "Go back", done: "Task rejected.",
    body: (reason) => ({ reason }),
  },
  complete: {
    title: "Complete this task?", description: "You can't change the task after this.",
    label: "Completion notes (optional)", maxLength: 2000, confirmLabel: "Complete task", cancelLabel: "Go back", tone: "primary",
    done: "Task completed.", body: (note) => ({ note: note || null }),
  },
  cancel: {
    title: "Cancel this task?", description: "Nobody can work on it any more. It stays in the list as cancelled.",
    label: "Reason", required: true, confirmLabel: "Cancel task", cancelLabel: "Go back", done: "Task cancelled.",
    body: (reason) => ({ reason }),
  },
};

// Only for the employee, while the task is in progress
export function ProgressForm({ task }) {
  const { can } = usePermissions();
  const { mutate, isPending, error } = useTaskAction();
  const [progress, setProgress] = useState(String(task.progress));
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState("");
  if (!task.isMine || task.status !== "IN_PROGRESS" || !can("tasks.edit")) return null;

  const submit = (e) => {
    e.preventDefault();
    if (!/^\d{1,2}$/.test(progress.trim())) return setProblem("Enter a whole number from 0 to 99.");
    setProblem("");
    mutate(
      { id: task.id, action: "progress", body: { progress: Number(progress), note: note.trim() || null } },
      { onSuccess: () => { toast.success("Progress saved."); setNote(""); } },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="grid gap-4 rounded-lg border border-line p-4 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
      <FormField id="task-progress" label="Progress (%)">
        <Input id="task-progress" inputMode="numeric" value={progress} onChange={(e) => setProgress(e.target.value)} />
      </FormField>
      <FormField id="task-progress-note" label="What did you do? (optional)">
        <Input id="task-progress-note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </FormField>
      <button type="submit" disabled={isPending} className={secondary}>Save progress</button>
      {(problem || error) && <p role="alert" className="text-sm text-red-600 sm:col-span-full">{problem || errorMessage(error)}</p>}
    </form>
  );
}

// The drawer's footer: what this person can do with the task now. onDialog tells the drawer to ignore Escape meanwhile.
export default function TaskActions({ task, onDialog, onLeave }) {
  const { can } = usePermissions();
  const { mutate, isPending, error, reset } = useTaskAction();
  const [dialog, setDialog] = useState(null);

  const open = (name) => {
    reset();
    setDialog(name);
    onDialog(Boolean(name));
  };
  const run = (action, body, message, after) =>
    mutate({ id: task.id, action, body }, { onSuccess: () => { toast.success(message); after?.(); } });

  const mine = task.isMine && can("tasks.edit");
  const manages = can("tasks.assign") && !isFinished(task);
  const working = mine && isInHand(task);

  const settings = DIALOGS[dialog];
  return (
    <section aria-label="Actions" className="space-y-3">
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onLeave} className={`${secondary} mr-auto`}>Close</button>
        {working && task.status === "ASSIGNED" && (
          <>
            <button type="button" disabled={isPending} onClick={() => run("accept", {}, "Task accepted.")} className={primary}>Accept</button>
            <button type="button" disabled={isPending} onClick={() => open("reject")} className={secondary}>Reject</button>
          </>
        )}
        {working && task.status === "ACCEPTED" && (
          <button type="button" disabled={isPending} onClick={() => run("start", {}, "Task started.")} className={primary}>Start task</button>
        )}
        {working && task.status === "IN_PROGRESS" && (
          <button type="button" disabled={isPending} onClick={() => open("complete")} className={primary}>Mark as completed</button>
        )}
        {manages && (
          <>
            <button type="button" onClick={() => open("assign")} className={working ? secondary : primary}>
              {isInHand(task) ? "Reassign" : "Assign"}
            </button>
            <button type="button" onClick={() => open("cancel")} className={secondary}>Cancel task</button>
          </>
        )}
      </div>
      {error && !dialog && <p role="alert" className="text-sm text-red-600">{errorMessage(error)}</p>}

      {dialog === "assign" && <AssignDialog tasks={[task]} onClose={() => open(null)} />}
      {settings && (
        <TextDialog
          {...settings}
          pending={isPending}
          error={error && errorMessage(error)}
          onCancel={() => open(null)}
          onSubmit={(text) =>
            run(dialog, settings.body(text), settings.done, () => {
              open(null);
              if (dialog === "reject") onLeave(); // no longer their task
            })}
        />
      )}
    </section>
  );
}
