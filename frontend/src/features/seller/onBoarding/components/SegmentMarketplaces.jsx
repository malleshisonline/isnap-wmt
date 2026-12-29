import { Clock } from "lucide-react";
import { formatPaise } from "../schemas/serviceSelectionSchema";

const segmentPrice = (plan, segmentId) => {
  if (!plan) return null;
  if (plan.basis === "GMV_COMMISSION") return ["Commission", "on monthly sales"];
  const rate = plan.rates.find((item) => item.segmentId === segmentId);
  if (!rate) return ["Not available", ""];
  if (plan.basis === "PER_SKU") return [formatPaise(rate.unitAmount), "per SKU, per marketplace"];
  return [formatPaise(rate.unitAmount), plan.billingCycle === "MONTHLY" ? "per marketplace / month" : "per marketplace"];
};

// One row per segment: its marketplaces, turnaround time and price
export default function SegmentMarketplaces({ service, plan, choice, onToggle, onSkuChange }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-ink">Choose your marketplaces</h3>
      <div className="divide-y divide-line rounded-xl border border-line">
        {service.segments.map((segment) => {
          const price = segmentPrice(plan, segment.id);
          const turnaround = plan?.rates.find((rate) => rate.segmentId === segment.id)?.turnaround;
          const picked = segment.marketplaces.filter(({ id }) => choice.marketplaceIds.includes(id));

          return (
            <fieldset key={segment.id} className="min-w-0 p-4">
              <legend className="sr-only">{segment.name}</legend>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <div>
                  <p aria-hidden="true" className="font-semibold text-ink">{segment.name}</p>
                  {turnaround && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                      <Clock size={13} aria-hidden="true" /> {turnaround}
                    </p>
                  )}
                </div>
                {price && (
                  <p className="text-sm text-muted sm:text-right">
                    <b className="text-base text-[#1f6b1f] dark:text-green-400">{price[0]}</b> {price[1]}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {segment.marketplaces.map(({ id, name, logoUrl }) => {
                  const checked = choice.marketplaceIds.includes(id);
                  return (
                    <label
                      key={id}
                      className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm text-ink ${checked ? "border-[#268b1a] bg-green-50 dark:bg-green-950/40" : "border-line bg-surface hover:border-[#268b1a]"}`}
                    >
                      <input type="checkbox" checked={checked} onChange={() => onToggle(id)} className="size-4 accent-[#268b1a]" />
                      {logoUrl && <img src={logoUrl} alt="" className="size-5 object-contain" />}
                      {name}
                    </label>
                  );
                })}
              </div>

              {plan?.basis === "PER_SKU" && picked.length > 0 && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {picked.map(({ id, name }) => (
                    <label key={id} className="block text-sm text-ink">
                      <span className="mb-1 block">{name}: number of SKUs</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="e.g. 100"
                        value={choice.skuCounts[id] ?? ""}
                        onChange={(event) => onSkuChange(id, event.target.value.replace(/\D/g, ""))}
                        className="h-11 w-full rounded-lg border border-line bg-field px-3 text-ink"
                      />
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
