import { billingLabel, formatPaise, planPrice, slabLabel, termLabel } from "../schemas/serviceSelectionSchema";

const CommissionTable = ({ slabs }) => (
  <table className="mt-3 w-full text-left text-sm text-ink">
    <caption className="pb-2 text-left text-xs text-muted">
      Commission on your monthly GMV (total sales value), per marketplace
    </caption>
    <thead className="bg-thead text-xs text-muted">
      <tr>
        <th scope="col" className="px-3 py-2 font-medium">Monthly GMV</th>
        <th scope="col" className="px-3 py-2 text-right font-medium">Commission</th>
      </tr>
    </thead>
    <tbody>
      {slabs.map((slab, index) => (
        <tr key={slab.minMonthlyGmv} className="border-t border-line">
          <td className="px-3 py-2">{slabLabel(slabs, index)}</td>
          <td className="px-3 py-2 text-right font-semibold">{slab.commissionBps / 100}%</td>
        </tr>
      ))}
    </tbody>
  </table>
);

// Shown only when a service can be bought in more than one way
export default function PricingPlans({ service, planId, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold text-ink">Choose one pricing option</legend>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {service.pricingPlans.map((plan) => {
          const checked = plan.id === planId;
          return (
            <div
              key={plan.id}
              className={`rounded-xl border p-4 ${checked ? "border-[#268b1a] bg-green-50 dark:bg-green-950/40" : "border-line bg-surface hover:border-[#268b1a]"}`}
            >
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="radio"
                  name={`plan-${service.id}`}
                  checked={checked}
                  onChange={() => onChange(plan.id)}
                  className="mt-1 size-4 shrink-0 accent-[#268b1a]"
                />
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{plan.name}</span>
                  <span className="block text-lg font-bold text-[#1f6b1f] dark:text-green-400">{planPrice(plan)}</span>
                  <span className="block text-xs text-muted">
                    {billingLabel(plan)}{plan.termMonths && ` · ${termLabel(plan.termMonths)}`}
                  </span>
                  {plan.description && <span className="mt-1 block text-sm text-muted">{plan.description}</span>}
                </span>
              </label>
              {plan.commissionSlabs.length > 0 && <CommissionTable slabs={plan.commissionSlabs} />}
              {plan.depositAmount && (
                <p className="mt-3 rounded-lg bg-field px-3 py-2 text-sm text-ink">
                  Refundable deposit: <b>{formatPaise(plan.depositAmount)}</b>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
