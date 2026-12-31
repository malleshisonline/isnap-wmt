import { useMutation } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import ConfirmDialog from "../../../../components/ui/ConfirmDialog";
import { errorMessage } from "../../../../lib/errorMessage";
import { downloadPrivateFile } from "../../../../lib/privateFile";
import { toast } from "../../../../lib/toast";
import { getProductFileLink } from "../api/productsApi";
import { useRemoveProduct } from "../hooks/useProducts";
import SubmissionList from "./SubmissionList";

export default function OwnSubmissions({ items, canRemove }) {
  const [removing, setRemoving] = useState(null); // { id, title }
  const download = useMutation({ mutationFn: (id) => downloadPrivateFile(() => getProductFileLink(id)) });
  const remove = useRemoveProduct();

  const close = () => {
    remove.reset();
    setRemoving(null);
  };
  const confirm = () =>
    remove.mutate(removing.id, { onSuccess: () => { toast.success("Removed."); setRemoving(null); } });

  return (
    <section className="space-y-3 rounded-xl border border-line bg-surface p-4 shadow-sm sm:p-5">
      <h2 className="text-lg font-bold text-ink">What you have sent</h2>
      {items.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-8 text-center text-sm text-muted">Nothing yet. Your files and links will appear here.</p>
      ) : (
        <SubmissionList
          items={items}
          canOpen
          pending={download.isPending}
          onDownload={download.mutate}
          renderExtra={canRemove && (({ id }, title) => (
            <button type="button" aria-label={`Remove ${title}`} onClick={() => setRemoving({ id, title })} className="grid size-11 cursor-pointer place-items-center rounded-md border border-line bg-surface text-red-600">
              <Trash2 size={16} aria-hidden="true" />
            </button>
          ))}
        />
      )}
      {download.error && <p role="alert" className="text-sm text-red-600">{errorMessage(download.error, "Couldn't download the file.")}</p>}
      {removing && (
        <ConfirmDialog
          title="Remove this from your list?"
          description={`Our team will no longer see "${removing.title}".`}
          confirmLabel="Remove"
          pending={remove.isPending}
          error={remove.error && errorMessage(remove.error)}
          onConfirm={confirm}
          onCancel={close}
        />
      )}
    </section>
  );
}
