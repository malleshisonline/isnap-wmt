import PayNow from "../../onBoarding/components/PayNow";
import { formatPaise } from "../../onBoarding/schemas/serviceSelectionSchema";
import { usePayBill } from "../hooks/useBills";
import { billDay, billStatus } from "../schemas/billSchema";

const Row = ({ label, value, strong }) => (
  <div className={`flex justify-between gap-4 ${strong ? "text-base font-bold" : ""}`}>
    <dt>{label}</dt>
    <dd className="shrink-0">{value}</dd>
  </div>
);

export default function BillCard({ bill }) {
  const payment = usePayBill(bill);
  const status = billStatus(bill);
  const period = `${billDay(bill.periodStart)} to ${billDay(bill.periodEnd)}`;

  return (
    <article aria-label={`Bill for ${period}`} className="space-y-4 rounded-xl border border-line bg-surface p-4 text-sm text-ink sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{period}</h2>
          <p className="mt-1 text-muted">
            {bill.status === "PAID" ? `Paid on ${new Date(bill.paidAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}` : `Due on ${billDay(bill.dueDate)}`}
          </p>
        </div>
        <span className={`rounded px-3 py-1 text-xs font-semibold ${status.className}`}>{status.label}</span>
      </header>

      <dl className="space-y-2">
        {bill.lines.map((line) => <Row key={line.id} label={line.description} value={formatPaise(line.amount)} />)}
        <Row label="GST" value={formatPaise(bill.gstAmount)} />
        <Row label="Total" value={formatPaise(bill.totalAmount)} strong />
      </dl>

      {bill.paymentId && <p className="break-all text-muted">Payment ID: {bill.paymentId}</p>}
      {bill.status === "DUE" && !payment.confirmed && <PayNow amount={bill.totalAmount} payment={payment} />}
    </article>
  );
}
