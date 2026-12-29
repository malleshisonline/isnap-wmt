import { billDay, billStatus } from "../../../seller/bills/schemas/billSchema";
import { formatPaise } from "../../../seller/onBoarding/schemas/serviceSelectionSchema";

// Read-only: bills are created every month and paid by the seller
export default function SellerBills({ bills }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="bg-thead">
          <tr>
            {["Period", "Due date", "Total", "Status"].map((heading) => (
              <th key={heading} scope="col" className="px-4 py-3 text-left font-semibold">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {bills.map((bill) => {
            const status = billStatus(bill);
            return (
              <tr key={bill.id} className="border-t border-line text-muted">
                <td className="px-4 py-3 text-ink">{billDay(bill.periodStart)} to {billDay(bill.periodEnd)}</td>
                <td className="px-4 py-3">{billDay(bill.dueDate)}</td>
                <td className="px-4 py-3">{formatPaise(bill.totalAmount)}</td>
                <td className="px-4 py-3"><span className={`rounded px-3 py-1 text-xs ${status.className}`}>{status.label}</span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
