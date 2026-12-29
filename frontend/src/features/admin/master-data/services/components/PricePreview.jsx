import { useState } from "react";
import { formatPaise } from "../../../../seller/onBoarding/schemas/serviceSelectionSchema";
import { serviceErrorMessage, usePricePreview } from "../hooks/useServices";

const control = "h-12 w-full rounded-lg border border-line bg-field px-3 text-sm text-ink";

// Shows what a seller would pay. The server does the calculation, exactly as for a real order.
export default function PricePreview({ service }) {
  const [planId, setPlanId] = useState(service.pricingPlans[0]?.id ?? "");
  const [chosen, setChosen] = useState({}); // { [marketplaceId]: SKU count as text }
  const { mutate, reset, data, isPending, error } = usePricePreview();
  const plan = service.pricingPlans.find((item) => item.id === planId);
  const perSku = plan?.basis === "PER_SKU";

  if (!plan) return <p className="text-sm text-muted">Add a pricing plan to preview the price.</p>;

  // An old result must not stay on screen next to a new selection
  const change = (update) => { reset(); update(); };
  const toggle = (id) => change(() => setChosen(({ [id]: current, ...rest }) =>
    current === undefined ? { ...rest, [id]: "1" } : rest));

  const submit = (event) => {
    event.preventDefault();
    mutate({
      id: service.id,
      payload: {
        pricingPlanId: planId,
        marketplaces: Object.entries(chosen).map(([marketplaceId, skus]) => ({
          marketplaceId,
          ...(perSku && { skuCount: Number(skus) }),
        })),
      },
    });
  };

  const totals = data && [
    ["One-time, with GST", data.summary.oneTime.total],
    ["Monthly, with GST", data.summary.monthly.total],
    ["Refundable deposit", data.summary.refundableDeposit],
  ].filter(([, amount]) => amount > 0);

  return (
    <form onSubmit={submit} className="space-y-5">
      <label className="block text-sm">
        <span className="mb-2 block font-medium text-ink">Pricing plan</span>
        <select value={planId} onChange={(e) => change(() => setPlanId(e.target.value))} className={control}>
          {service.pricingPlans.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>

      {service.needsMarketplaces && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Marketplaces</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {service.marketplaces.map((m) => (
              <div key={m.id} className="flex min-h-10 items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" checked={chosen[m.id] !== undefined} onChange={() => toggle(m.id)} />
                  {m.name}
                </label>
                {perSku && chosen[m.id] !== undefined && (
                  <input
                    type="number"
                    min="1"
                    max="100000"
                    required
                    aria-label={`SKUs on ${m.name}`}
                    value={chosen[m.id]}
                    onChange={(e) => change(() => setChosen({ ...chosen, [m.id]: e.target.value }))}
                    className="h-10 w-24 rounded-lg border border-line bg-field px-3 text-sm text-ink"
                  />
                )}
              </div>
            ))}
          </div>
        </fieldset>
      )}

      {error && <p role="alert" className="text-sm text-red-600">{serviceErrorMessage(error, "Couldn't calculate the price.")}</p>}
      {data && (
        <section role="status" className="rounded-lg border border-line p-4 text-sm text-ink">
          {data.charges.map((line) => (
            <p key={`${line.type}-${line.marketplaceId}`} className="flex justify-between gap-4 py-1 text-muted">
              <span>{line.description}{line.quantity > 1 && ` × ${line.quantity}`}</span>
              <span>{formatPaise(line.amount)}</span>
            </p>
          ))}
          {totals.map(([label, amount]) => (
            <p key={label} className="flex justify-between gap-4 border-t border-line py-2 font-semibold">
              <span>{label}</span><span>{formatPaise(amount)}</span>
            </p>
          ))}
          {data.summary.hasCommission && <p className="pt-2 text-muted">Plus commission on the seller's actual monthly sales.</p>}
        </section>
      )}
      <button type="submit" disabled={isPending} className="h-12 w-full cursor-pointer rounded-lg bg-[#2fb81b] text-sm font-medium text-white disabled:opacity-60">
        {isPending ? "Calculating..." : "Calculate price"}
      </button>
    </form>
  );
}
