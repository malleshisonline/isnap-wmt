import { useMutation } from "@tanstack/react-query";
import { errorMessage } from "../../../../lib/errorMessage";
import DocumentStatus from "../../../seller/documents/components/DocumentStatus";
import { uploadedOn } from "../../../seller/documents/schemas/documentSchema";
import { getSellerBankAccount, getSellerDocumentLink } from "../api/sellersApi";
import { useSellerDocuments } from "../hooks/useSellers";

const button = "h-9 cursor-pointer rounded-md border border-line px-4 text-sm text-ink disabled:opacity-60";

// Staff see which documents are uploaded. Only Admin gets the buttons (the API checks this too).
export default function SellerDocuments({ sellerId, isAdmin }) {
  const { data, isPending, error } = useSellerDocuments(sellerId);
  const open = useMutation({
    mutationFn: async (type) => {
      // Opened before the request, otherwise the browser blocks it as a pop-up
      const tab = window.open("", "_blank");
      try {
        const { url } = await getSellerDocumentLink(sellerId, type);
        if (!tab) throw Object.assign(new Error(), { userMessage: "Allow pop-ups for this site to view the file." });
        tab.opener = null;
        tab.location.replace(url);
      } catch (err) {
        tab?.close();
        throw err;
      }
    },
  });
  // A mutation, so the account number is never kept in the query cache
  const bank = useMutation({ mutationFn: () => getSellerBankAccount(sellerId), gcTime: 0 });
  const failed = open.error ?? bank.error;

  if (isPending) return <p role="status" className="text-sm text-muted">Loading documents...</p>;
  if (error) return <p role="alert" className="text-sm text-red-600">{errorMessage(error, "Couldn't load the documents.")}</p>;
  if (!data.required && !data.items.some((item) => item.uploadedAt)) {
    return <p className="text-sm text-muted">Not needed yet. Documents are collected after onboarding from sellers who bought Brand Launch.</p>;
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink">{data.completed} of {data.total} complete</p>
      <ul className="divide-y divide-line rounded-md border border-line">
        {data.items.map((item) => (
          <li key={item.type} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
            <div>
              <p className="text-ink">{item.label}{item.proofKind && ` (${item.proofKind})`}</p>
              {item.uploadedAt && <p className="text-xs text-muted">Uploaded on {uploadedOn(item.uploadedAt)}</p>}
              {item.uploadedAt && !item.complete && <p className="text-xs text-muted">Bank details are missing</p>}
            </div>
            <div className="flex items-center gap-3">
              <DocumentStatus complete={item.complete} />
              {isAdmin && item.uploadedAt && (
                <button type="button" aria-label={`View ${item.label}`} disabled={open.isPending} onClick={() => open.mutate(item.type)} className={button}>View</button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {isAdmin && (bank.data ? (
        <p className="break-words text-sm text-ink">{bank.data.holderName}, account {bank.data.accountNumber}, IFSC {bank.data.ifsc}</p>
      ) : (
        <button type="button" disabled={bank.isPending} onClick={() => bank.mutate()} className={button}>Show bank details</button>
      ))}
      {failed && <p role="alert" className="text-sm text-red-600">{errorMessage(failed, "Couldn't open this.")}</p>}
    </div>
  );
}
