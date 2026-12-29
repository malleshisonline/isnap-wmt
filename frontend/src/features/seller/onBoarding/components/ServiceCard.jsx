import { Check, Clock } from "lucide-react";
import {
  billingLabel, formatPaise, isSelected, linesFor, planOf, planPrice, totalsOf,
} from "../schemas/serviceSelectionSchema";
import PricingPlans from "./PricingPlans";
import SegmentMarketplaces from "./SegmentMarketplaces";

export default function ServiceCard({ service, choice, error, onChange, onClear }) {
  const plan = planOf(service, choice);
  const selected = isSelected(service, choice);
  const { oneTime, monthly, deposit } = totalsOf(linesFor(service, choice));
  const onlyPlan = service.pricingPlans.length === 1 ? service.pricingPlans[0] : null;
  const count = choice.marketplaceIds.length;

  const toggleMarketplace = (id) =>
    onChange({
      marketplaceIds: choice.marketplaceIds.includes(id)
        ? choice.marketplaceIds.filter((item) => item !== id)
        : [...choice.marketplaceIds, id],
    });

  return (
    <section
      id={`service-${service.id}`}
      aria-labelledby={`service-title-${service.id}`}
      className={`scroll-mt-4 space-y-5 rounded-2xl border bg-surface p-4 sm:p-6 ${error ? "border-red-500" : selected ? "border-[#268b1a]" : "border-line"}`}
    >
      <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <h2 id={`service-title-${service.id}`} className="text-xl font-bold text-ink">{service.name}</h2>
          {service.description && <p className="mt-1 text-sm text-muted">{service.description}</p>}
          {service.turnaround && (
            <p className="mt-2 flex items-start gap-1.5 text-sm text-ink">
              <Clock size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#268b1a]" />
              <span><b>Turnaround time:</b> {service.turnaround}</span>
            </p>
          )}
        </div>
        {onlyPlan && (
          <p className="shrink-0 text-sm text-muted md:text-right">
            <b className="block text-lg text-[#1f6b1f] dark:text-green-400">{planPrice(onlyPlan)}</b>
            {billingLabel(onlyPlan)}
          </p>
        )}
      </header>

      {service.inclusions.length > 0 && (
        <details className="rounded-xl bg-field px-4 py-3 text-sm text-ink">
          <summary className="cursor-pointer font-semibold">What&apos;s included ({service.inclusions.length})</summary>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {service.inclusions.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-[#268b1a]" /> {item}
              </li>
            ))}
          </ul>
        </details>
      )}

      {!onlyPlan && (
        <PricingPlans service={service} planId={choice.planId} onChange={(planId) => onChange({ planId })} />
      )}

      {service.needsMarketplaces ? (
        <SegmentMarketplaces
          service={service}
          plan={plan}
          choice={choice}
          onToggle={toggleMarketplace}
          onSkuChange={(id, value) => onChange({ skuCounts: { ...choice.skuCounts, [id]: value } })}
        />
      ) : (
        <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={choice.selected}
            onChange={(event) => onChange({ selected: event.target.checked })}
            className="size-4 accent-[#268b1a]"
          />
          Add this service
        </label>
      )}

      {error && <p role="alert" className="text-sm font-medium text-red-600">{error}</p>}

      {selected && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-green-50 px-4 py-3 text-sm text-ink dark:bg-green-950/40">
          <span>
            {count > 0 && `${count} marketplace${count === 1 ? "" : "s"} selected. `}
            {oneTime.amount > 0 && <><b>{formatPaise(oneTime.amount)}</b> one-time </>}
            {monthly.amount > 0 && <><b>{formatPaise(monthly.amount)}</b> per month </>}
            {deposit > 0 && <><b>{formatPaise(deposit)}</b> refundable deposit + commission on sales </>}
            {(oneTime.amount > 0 || monthly.amount > 0) && "+ GST"}
          </span>
          <button type="button" onClick={onClear} className="cursor-pointer font-semibold text-[#1f6b1f] underline dark:text-green-400">
            Clear
          </button>
        </div>
      )}
    </section>
  );
}
