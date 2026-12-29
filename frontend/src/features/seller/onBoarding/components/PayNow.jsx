import { LoaderCircle, Lock } from "lucide-react";
import { CheckoutError } from "../api/razorpayCheckout";
import { onboardingErrorMessage } from "../hooks/useBusinessInfo";
import { formatPaise } from "../schemas/serviceSelectionSchema";

const errorMessage = (error) =>
  error instanceof CheckoutError ? error.message : onboardingErrorMessage(error);

function Confirming({ confirm }) {
  if (confirm.isError) {
    return (
      <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-ink">
        <p className="font-semibold">We couldn&apos;t confirm your payment yet.</p>
        <p className="mt-1">Don&apos;t pay again. {onboardingErrorMessage(confirm.error)}</p>
        <button type="button" onClick={() => confirm.refetch()} disabled={confirm.isFetching} className="mt-3 h-11 cursor-pointer rounded-md border border-line bg-surface px-4 disabled:opacity-60">
          {confirm.isFetching ? "Checking..." : "Check again"}
        </button>
      </div>
    );
  }
  return (
    <div role="status" className="flex items-start gap-3 rounded-xl border border-line bg-surface p-5 text-sm text-ink">
      <LoaderCircle size={20} aria-hidden="true" className="shrink-0 animate-spin text-[#268b1a]" />
      <div>
        <p className="font-semibold">Confirming your payment...</p>
        <p className="mt-1 text-muted">This can take a minute. Don&apos;t pay again or close this page.</p>
        {confirm.data && (
          <button type="button" onClick={() => confirm.refetch()} disabled={confirm.isFetching} className="mt-3 h-11 cursor-pointer rounded-md border border-line px-4 disabled:opacity-60">
            Check now
          </button>
        )}
      </div>
    </div>
  );
}

export default function PayNow({ amount, payment: { pay, confirm, confirming, rejected } }) {
  if (confirming) return <Confirming confirm={confirm} />;

  const error = pay.error || (rejected && !pay.isPending ? confirm.error : null);
  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-sm text-red-600">{errorMessage(error)}</p>}
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-muted">
          <Lock size={16} aria-hidden="true" className="shrink-0" /> Secure payment by Razorpay: UPI, cards or net banking
        </p>
        <button type="button" onClick={() => pay.mutate()} disabled={pay.isPending} className="h-12 w-full cursor-pointer rounded-lg bg-[#14461a] px-6 font-semibold text-white transition-colors hover:bg-[#103b16] disabled:cursor-default disabled:opacity-60 sm:w-auto">
          {pay.isPending ? "Payment in progress..." : error ? "Try again" : `Pay ${formatPaise(amount)}`}
        </button>
      </div>
    </div>
  );
}
