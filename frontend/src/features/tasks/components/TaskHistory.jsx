import { MessageSquareText, Send } from "lucide-react";
import { useState } from "react";
import { FormField, Textarea } from "../../../components/ui/FormField";
import { errorMessage } from "../../../lib/errorMessage";
import { useTaskAction } from "../hooks/useTasks";
import { ACTIVITIES, HISTORY_STATUSES, momentLabel } from "../schemas/tasksSchema";

const list = "mt-3 divide-y divide-line rounded-lg border border-line text-sm";
const noteStyle = "mt-1 whitespace-pre-wrap break-words text-ink";

export function Activities({ task }) {
  const [note, setNote] = useState("");
  const { mutate, isPending, error } = useTaskAction();
  const submit = (e) => {
    e.preventDefault();
    if (note.trim()) mutate({ id: task.id, action: "comments", body: { note: note.trim() } }, { onSuccess: () => setNote("") });
  };

  return (
    <section>
      <h3 className="flex items-center gap-3 text-base font-semibold text-ink">
        <MessageSquareText size={20} aria-hidden="true" /> Comments and activity
      </h3>
      <form onSubmit={submit} className="mt-3 space-y-3">
        <FormField id="task-comment" label="Add a comment">
          <Textarea id="task-comment" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
        </FormField>
        {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error)}</p>}
        <button type="submit" disabled={isPending || !note.trim()} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-md border border-[#3fa535] bg-green-50 px-5 text-sm font-medium text-green-700 disabled:cursor-not-allowed disabled:opacity-60">
          <Send size={16} aria-hidden="true" /> Add comment
        </button>
      </form>
      {task.activities.length > 0 && (
        <ul className={list}>
          {task.activities.map(({ id, type, progress, note: text, createdAt, by }) => (
            <li key={id} className="px-4 py-3">
              <p className="text-xs text-muted">
                <span className="font-medium text-ink">{by}</span> {ACTIVITIES[type]}{type === "PROGRESS" && ` to ${progress}%`} · {momentLabel(createdAt)}
              </p>
              {text && <p className={noteStyle}>{text}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Only managers receive it from the server
export function AssignmentHistory({ assignments }) {
  if (!assignments?.length) return null;
  return (
    <section>
      <h3 className="text-sm font-semibold text-ink">Assignment history</h3>
      <ol className={list}>
        {assignments.map((row) => (
          <li key={row.id} className="px-4 py-3">
            <p className="font-medium text-ink">{row.employee}: {HISTORY_STATUSES[row.status]}</p>
            <p className="mt-1 text-xs text-muted">
              {[
                `Assigned by ${row.assignedBy} on ${momentLabel(row.assignedAt)}`,
                row.respondedAt && `${row.status === "REJECTED" ? "Rejected" : "Accepted"} on ${momentLabel(row.respondedAt)}`,
                row.endedAt && row.status !== "REJECTED" && `Ended on ${momentLabel(row.endedAt)}`,
              ].filter(Boolean).join(" · ")}
            </p>
            {row.reason && <p className={noteStyle}>Reason for reassigning: {row.reason}</p>}
            {row.rejectReason && <p className={noteStyle}>Reason for rejecting: {row.rejectReason}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
