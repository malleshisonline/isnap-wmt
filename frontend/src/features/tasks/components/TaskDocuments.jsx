import { useMutation } from "@tanstack/react-query";
import { Download, Eye, FileText, IdCard, Info, Landmark, MapPin, ReceiptText } from "lucide-react";
import { errorMessage } from "../../../lib/errorMessage";
import { downloadPrivateFile, viewPrivateFile } from "../../../lib/privateFile";
import { uploadedOn } from "../../seller/documents/schemas/documentSchema";
import { getTaskBankAccount, getTaskDocumentLink } from "../api/tasksApi";
import { closedReason } from "../schemas/tasksSchema";

const ICONS = {
  PAN_CARD: IdCard, GST_CERTIFICATE: ReceiptText, BANK_PROOF: Landmark, ADDRESS_PROOF: MapPin, IDENTITY_PROOF: IdCard,
};
const button =
  "inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-line bg-surface px-2 text-xs font-medium text-ink disabled:cursor-wait disabled:opacity-60";

function BankDetails({ taskId }) {
  // A mutation, so the account number is never kept in the query cache
  const { mutate, data, isPending, error, reset } = useMutation({ mutationFn: () => getTaskBankAccount(taskId), gcTime: 0 });
  return (
    <div className="space-y-3 rounded-lg border border-line p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-medium text-ink">Bank account details</p>
        <button type="button" disabled={isPending} onClick={() => (data ? reset() : mutate())} className={`${button} max-w-44`}>
          {isPending ? "Loading..." : data ? "Hide bank details" : "Show bank details"}
        </button>
      </div>
      {data && (
        <dl className="grid gap-3 sm:grid-cols-3">
          {[["Account holder", data.holderName], ["Account number", data.accountNumber], ["IFSC", data.ifsc]].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-1 break-words text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {error && <p role="alert" className="text-red-600">{errorMessage(error, "Couldn't load the bank details.")}</p>}
    </div>
  );
}

// The API sends documents only for services that need them, and checks access again for every file
export default function TaskDocuments({ task }) {
  const { mutate, isPending, error } = useMutation({
    mutationFn: ({ type, download }) =>
      (download ? downloadPrivateFile : viewPrivateFile)(() => getTaskDocumentLink(task.id, type, download)),
  });
  if (!task.documents) return null;
  const { items, total, canOpen } = task.documents;
  const uploaded = items.filter((item) => item.uploadedAt).length;

  return (
    <section className="space-y-3">
      <div className="flex items-start gap-3">
        <FileText size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-ink" />
        <div>
          <h3 className="text-base font-semibold text-ink">Seller documents</h3>
          <p className="text-sm text-muted">{uploaded} of {total} uploaded by the seller</p>
        </div>
      </div>
      <p className="flex items-start gap-2 rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-700">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
        {canOpen ? "Use these files only for this task. Every view and download is recorded." : closedReason(task)}
      </p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ type, label, proofKind, uploadedAt }) => {
          const Icon = ICONS[type] ?? FileText;
          return (
            <li key={type} className={`flex flex-col items-center gap-1 rounded-lg border p-4 text-center ${uploadedAt ? "border-line bg-field" : "border-dashed border-line"}`}>
              <Icon size={24} aria-hidden="true" className={uploadedAt ? "text-green-700" : "text-muted"} />
              <p className="mt-1 text-sm font-medium text-ink">{label}</p>
              {proofKind && <p className="text-xs text-muted">{proofKind}</p>}
              <p className="text-xs text-muted">{uploadedAt ? `Uploaded on ${uploadedOn(uploadedAt)}` : "Not uploaded yet"}</p>
              {canOpen && uploadedAt && (
                <div className="mt-auto flex w-full gap-2 pt-3">
                  <button type="button" aria-label={`View ${label}`} disabled={isPending} onClick={() => mutate({ type, download: false })} className={button}>
                    <Eye size={14} aria-hidden="true" /> View
                  </button>
                  <button type="button" aria-label={`Download ${label}`} disabled={isPending} onClick={() => mutate({ type, download: true })} className={button}>
                    <Download size={14} aria-hidden="true" /> Download
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't open this file.")}</p>}
      {canOpen && <BankDetails taskId={task.id} />}
    </section>
  );
}
