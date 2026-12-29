import { formatPaise, slabLabel, termLabel } from "../../../seller/onBoarding/schemas/serviceSelectionSchema";

const ORDER_STATUS = {
  CONFIRMED: "Selected, agreement not signed yet",
  AGREED: "Agreement signed",
};
const CHARGE_TYPE = { ONE_TIME: "One-time", MONTHLY: "Monthly", REFUNDABLE_DEPOSIT: "Refundable deposit" };

// Read-only: the seller chooses services, and these prices were fixed when they saved
export default function SellerOrder({ order }) {
  const { oneTime, monthly, refundableDeposit, payableNow } = order.summary;
  const totals = [
    ["One-time services", oneTime.amount],
    ["GST on one-time services", oneTime.gst],
    refundableDeposit > 0 && ["Refundable deposit", refundableDeposit],
    ["Payable now", payableNow],
    monthly.total > 0 && ["Every month, including GST", monthly.total],
  ].filter(Boolean);

  return (
    <div className="space-y-5 text-sm text-ink">
      <p className="text-muted">{ORDER_STATUS[order.status] ?? order.status}</p>

      {order.items.map((item) => (
        <div key={item.id}>
          <h4 className="font-semibold">
            {item.serviceName}{item.planName && item.planName !== "Standard" && ` - ${item.planName}`}
          </h4>
          <p className="mt-1 text-muted">
            {item.termMonths && `${termLabel(item.termMonths)}. `}
            {item.commissionSlabs.length > 0 && `Marketplaces: ${item.marketplaces.map((m) => m.name).join(", ")}`}
          </p>

          {item.charges.length > 0 && (
            <div className="mt-2 overflow-x-auto rounded-md border border-line">
              <table className="w-full min-w-[520px]">
                <thead className="bg-thead">
                  <tr>
                    {["Marketplace", "Type", "Quantity", "Rate", "Amount", "GST"].map((heading) => (
                      <th key={heading} scope="col" className="px-4 py-3 text-left font-semibold">{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {item.charges.map((line) => (
                    <tr key={line.id} className="border-t border-line text-muted">
                      <td className="px-4 py-3 text-ink">{line.marketplace ?? "-"}</td>
                      <td className="px-4 py-3">{CHARGE_TYPE[line.type]}</td>
                      <td className="px-4 py-3">{line.quantity.toLocaleString("en-IN")}</td>
                      <td className="px-4 py-3">{formatPaise(line.unitAmount)}</td>
                      <td className="px-4 py-3">{formatPaise(line.amount)}</td>
                      <td className="px-4 py-3">{formatPaise(line.gstAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {item.commissionSlabs.length > 0 && (
            <ul className="mt-2 space-y-1 text-muted">
              {item.commissionSlabs.map((slab, index) => (
                <li key={slab.minMonthlyGmv}>
                  {slabLabel(item.commissionSlabs, index)}: <b className="text-ink">{slab.commissionBps / 100}%</b> of monthly sales
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}

      <dl className="max-w-sm space-y-2 rounded-md bg-field p-4">
        {totals.map(([label, amount]) => (
          <div key={label} className={`flex justify-between gap-4 ${label === "Payable now" ? "font-bold" : ""}`}>
            <dt>{label}</dt><dd>{formatPaise(amount)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
