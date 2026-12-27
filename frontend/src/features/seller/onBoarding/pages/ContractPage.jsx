import { Download } from "lucide-react";
import SignAgreementForm from "../components/SignAgreementForm";
import { useAgreement, useDownloadAgreement } from "../hooks/useAgreement";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { rupees } from "../schemas/serviceSelectionSchema";

export default function ContractPage() {
  const { data: agreement, isPending, error, refetch } = useAgreement();
  const download = useDownloadAgreement();

  if (isPending) return <p role="status" className="text-muted">Preparing your agreement...</p>;
  if (error) {
    return (
      <div role="alert">
        <p className="text-red-600">{onboardingErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="mt-3 cursor-pointer rounded-md border border-line px-5 py-2 text-ink">Try again</button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Review & Sign Contract</h1>
          <p className="mt-1 text-muted">Read the whole agreement before you sign.</p>
        </div>
        <button type="button" onClick={() => download.mutate()} disabled={download.isPending} className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60">
          <Download size={16} /> {download.isPending ? "Downloading..." : "Download PDF"}
        </button>
      </div>
      {download.error && <p role="alert" className="text-sm text-red-600">Couldn't download the PDF. Try again.</p>}

      {/^\s*<!doctype html\b/i.test(agreement.content)
        ? (
          <iframe
            title="Agreement text"
            srcDoc={agreement.content}
            sandbox=""
            referrerPolicy="no-referrer"
            className="h-[28rem] w-full rounded-xl border border-line bg-white"
          />
        )
        : (
          <article tabIndex={0} aria-label="Agreement text" className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-surface p-6 text-sm leading-6 text-ink">
            {agreement.content}
          </article>
        )}

      <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-ink">
        Agreement amount: <b>{rupees(agreement.totalAmount / 100)}</b>
      </p>

      {agreement.status === "PENDING"
        ? <SignAgreementForm key={agreement.contentHash} agreement={agreement} onReload={refetch} />
        : <p role="status" className="text-green-700">This agreement is already signed.</p>}
    </div>
  );
}
