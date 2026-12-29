import { formatPaise } from "../schemas/serviceSelectionSchema";

const Row = ({ label, value, strong }) => (
  <div className={`flex justify-between gap-4 ${strong ? "text-base font-bold" : ""}`}>
    <dt>{label}</dt>
    <dd className="shrink-0 text-right">{value}</dd>
  </div>
);

// The amounts come from the server, so they always match the agreement text
export default function AgreementSummary({ agreement: { summary, totalAmount } }) {
  return (
    <section aria-label="Agreement amounts" className="rounded-xl border border-line bg-surface p-4 text-sm text-ink sm:p-6">
      <dl className="space-y-2">
        {summary && (
          <>
            <Row label="One-time services" value={formatPaise(summary.oneTime.amount)} />
            <Row label="GST on one-time services" value={formatPaise(summary.oneTime.gst)} />
            {summary.refundableDeposit > 0 && (
              <Row label="Refundable deposit" value={formatPaise(summary.refundableDeposit)} />
            )}
          </>
        )}
        <Row label="Payable now" value={formatPaise(totalAmount)} strong />
      </dl>
      {summary?.monthly.total > 0 && (
        <p className="mt-3 border-t border-line pt-3">
          Then <b>{formatPaise(summary.monthly.total)}</b> every month, including GST. Billed separately.
        </p>
      )}
      {summary?.hasCommission && (
        <p className="mt-3 border-t border-line pt-3">
          Commission is charged later, on your actual monthly sales. The rates are in the agreement.
        </p>
      )}
    </section>
  );
}
