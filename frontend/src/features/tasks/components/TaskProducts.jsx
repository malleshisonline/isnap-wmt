import { useMutation } from "@tanstack/react-query";
import { Info, Package } from "lucide-react";
import { errorMessage } from "../../../lib/errorMessage";
import { downloadPrivateFile } from "../../../lib/privateFile";
import SubmissionList from "../../seller/products/components/SubmissionList";
import { getTaskProductLink } from "../api/tasksApi";
import { closedReason } from "../schemas/tasksSchema";

// The API sends products only for listing tasks, and checks access again for every download
export default function TaskProducts({ task }) {
  const { mutate, isPending, error } = useMutation({
    mutationFn: (submissionId) => downloadPrivateFile(() => getTaskProductLink(task.id, submissionId)),
  });
  if (!task.products) return null;
  const { items, canOpen } = task.products;

  return (
    <section className="space-y-3">
      <div className="flex items-start gap-3">
        <Package size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-ink" />
        <div>
          <h3 className="text-base font-semibold text-ink">Product files and images</h3>
          <p className="text-sm text-muted">Sent by the seller, newest first</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-6 text-center text-sm text-muted">The seller has not sent any product files or image links yet.</p>
      ) : (
        <>
          {!canOpen && (
            <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
              <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" /> {closedReason(task)}
            </p>
          )}
          <SubmissionList items={items} canOpen={canOpen} pending={isPending} onDownload={mutate} />
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't download the file.")}</p>}
    </section>
  );
}
