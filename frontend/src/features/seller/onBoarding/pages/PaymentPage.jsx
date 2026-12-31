import { Download } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import AgreementSummary from "../components/AgreementSummary";
import PaymentReceived from "../components/PaymentReceived";
import PayNow from "../components/PayNow";
import { useDownloadAgreement } from "../hooks/useAgreement";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { usePayment, usePayNow } from "../hooks/usePayment";
import Loading from "../../../../components/ui/Loading";

export default function PaymentPage() {
  const { status } = useOutletContext();
  const { data, isPending, error, refetch } = usePayment();
  const payment = usePayNow();
  const download = useDownloadAgreement();

  if (isPending) return <Loading label="Loading your payment..." />;
  if (!data) {
    return (
      <div role="alert">
        <p className="text-red-600">{onboardingErrorMessage(error)}</p>
        <button type="button" onClick={() => refetch()} className="mt-3 cursor-pointer rounded-md border border-line px-5 py-2 text-ink">Try again</button>
      </div>
    );
  }

  const done = status === "PASSWORD_PENDING" || payment.confirmed;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-3xl font-bold text-ink">Payment</h1>
          <p className="mt-1 text-muted">Your agreement is signed.{!done && " Pay the amount below to continue."}</p>
        </div>
        <button type="button" onClick={() => download.mutate()} disabled={download.isPending} className="flex h-11 cursor-pointer items-center gap-2 rounded-md border border-line bg-surface px-4 text-sm text-ink disabled:opacity-60">
          <Download size={16} /> {download.isPending ? "Downloading..." : "Download signed agreement"}
        </button>
      </div>
      {download.error && <p role="alert" className="text-sm text-red-600">Couldn&apos;t download the PDF. Try again.</p>}

      {done ? <PaymentReceived amount={data.amount} paymentId={data.paymentId} /> : (
        <>
          <AgreementSummary agreement={{ summary: data.summary, totalAmount: data.amount }} />
          <PayNow amount={data.amount} payment={payment} />
        </>
      )}
    </div>
  );
}
