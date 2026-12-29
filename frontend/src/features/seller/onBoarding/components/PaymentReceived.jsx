import { CircleCheck } from "lucide-react";
import { formatPaise } from "../schemas/serviceSelectionSchema";

export default function PaymentReceived({ amount, paymentId }) {
  return (
    <section role="status" className="flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-5 text-ink">
      <CircleCheck aria-hidden="true" className="shrink-0 text-[#268b1a]" />
      <div className="min-w-0">
        <p className="font-semibold">{amount > 0 ? `Payment of ${formatPaise(amount)} received` : "No payment is due now"}</p>
        {paymentId && <p className="mt-1 break-all text-sm text-muted">Payment ID: {paymentId}</p>}
      </div>
    </section>
  );
}
