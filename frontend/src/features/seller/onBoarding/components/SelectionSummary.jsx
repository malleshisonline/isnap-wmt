import { formatPaise, linesFor, planOf, totalsOf } from "../schemas/serviceSelectionSchema";

const Row = ({ label, value, strong }) => (
  <div className={`flex justify-between gap-4 ${strong ? "text-base font-bold" : ""}`}>
    <dt>{label}</dt>
    <dd className="shrink-0 text-right">{value}</dd>
  </div>
);

const detail = (line) => {
  if (line.type === "REFUNDABLE_DEPOSIT") return "";
  if (line.quantity == null) return " (enter SKUs)";
  return line.quantity > 1 ? ` (${line.quantity.toLocaleString("en-IN")} × ${formatPaise(line.unitAmount)})` : "";
};

// selected: [{ service, choice }]
export default function SelectionSummary({ selected }) {
  const { oneTime, monthly, deposit, payableNow } = totalsOf(
    selected.flatMap(({ service, choice }) => linesFor(service, choice)),
  );

  return (
    <section aria-labelledby="summary-title" className="rounded-2xl border border-line bg-surface p-4 text-sm text-ink sm:p-6">
      <h2 id="summary-title" className="text-xl font-bold">Your price breakdown</h2>

      <div className="mt-4 space-y-4">
        {selected.map(({ service, choice }) => {
          const plan = planOf(service, choice);
          return (
            <div key={service.id}>
              <h3 className="font-semibold">
                {service.name}{service.pricingPlans.length > 1 && plan && ` · ${plan.name}`}
              </h3>
              <dl className="mt-1 space-y-1 text-muted">
                {linesFor(service, choice).map((line) => (
                  <Row
                    key={line.key}
                    label={`${line.label}${detail(line)}`}
                    value={line.amount == null ? "–" : `${formatPaise(line.amount)}${line.type === "MONTHLY" ? " / month" : ""}`}
                  />
                ))}
                {plan?.basis === "GMV_COMMISSION" && (
                  <p>Commission is charged later, on your actual monthly sales on each marketplace.</p>
                )}
                {!plan && <p>Choose a pricing option to see the price.</p>}
              </dl>
            </div>
          );
        })}
      </div>

      <dl className="mt-5 space-y-2 border-t border-line pt-4">
        <Row label="One-time services" value={formatPaise(oneTime.amount)} />
        <Row label="GST on one-time services" value={formatPaise(oneTime.gst)} />
        {deposit > 0 && <Row label="Refundable deposit" value={formatPaise(deposit)} />}
        <Row label="Payable now" value={formatPaise(payableNow)} strong />
      </dl>

      {monthly.amount > 0 && (
        <dl className="mt-4 space-y-2 rounded-xl bg-field p-4">
          <Row label="Monthly fee" value={formatPaise(monthly.amount)} />
          <Row label="GST on monthly fee" value={formatPaise(monthly.gst)} />
          <Row label="Payable every month" value={formatPaise(monthly.amount + monthly.gst)} strong />
          <p className="text-xs text-muted">Billed separately. Not included in the amount payable now.</p>
        </dl>
      )}
    </section>
  );
}
