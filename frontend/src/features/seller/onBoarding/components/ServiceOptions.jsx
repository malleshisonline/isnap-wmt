import { estimate, rupees } from "../schemas/serviceSelectionSchema";

const option = (on) =>
  `flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm text-ink ${on ? "border-[#268b1a] bg-green-50" : "border-line bg-surface"}`;
const title = "mb-2 text-sm font-semibold text-ink";

export default function ServiceOptions({ service, choice, onChange }) {
  const tiered = service.pricingModel === "TIERED";
  const perProduct = service.pricingModel === "PER_PRODUCT";
  const hasMarketplaces = service.needsMarketplaces;
  const hasDurations = service.durations.length > 0;
  const hasOptions = tiered || perProduct || hasMarketplaces || hasDurations ||
    service.pricingModel === "QUOTE" || service.pricingModel === "SALES_BAND";
  if (!hasOptions) return null;

  const price = estimate(service, choice);
  const quoteRequired = service.pricingModel === "QUOTE" ||
    service.pricingModel === "SALES_BAND" && service.estimatedPrice == null ||
    tiered && service.priceTiers.find((tier) => tier.id === choice.tierId)?.isCustomQuote;
  const toggle = (id) =>
    onChange({
      marketplaceIds: choice.marketplaceIds.includes(id)
        ? choice.marketplaceIds.filter((x) => x !== id)
        : [...choice.marketplaceIds, id],
    });

  return (
    <section aria-label={`${service.name} options`} className="rounded-xl border border-line bg-surface p-4">
      <h3 className="mb-3 font-semibold text-ink">{service.name}</h3>
      <div className="grid gap-5 md:grid-cols-3">
        {tiered && (
          <div className="space-y-2">
            <p className={title}>Product quantity</p>
            {service.priceTiers.map((t) => (
              <label key={t.id} className={option(choice.tierId === t.id)}>
                <input type="radio" name={`tier-${service.id}`} checked={choice.tierId === t.id} onChange={() => onChange({ tierId: t.id })} />
                {t.label}{t.isCustomQuote && " (custom quote)"}
              </label>
            ))}
          </div>
        )}
        {hasMarketplaces && (
          <div className="space-y-2">
            <p className={title}>Marketplaces</p>
            {service.marketplaces.map((m) => (
              <label key={m.id} className={option(choice.marketplaceIds.includes(m.id))}>
                <input type="checkbox" checked={choice.marketplaceIds.includes(m.id)} onChange={() => toggle(m.id)} />
                {m.logoUrl && <img src={m.logoUrl} alt="" className="size-6 object-contain" />}
                {m.name}
              </label>
            ))}
          </div>
        )}
        {perProduct && (
          <div className="space-y-2">
            <label className="block">
              <span className={`${title} block`}>Number of products / SKUs</span>
              <input
                type="number"
                min="1"
                step="1"
                value={choice.productCount ?? 1}
                onChange={(event) => onChange({ productCount: Number(event.target.value) })}
                className="h-11 w-full rounded-lg border border-line bg-field px-3 text-sm text-ink"
              />
            </label>
            {service.imagePricePerImage != null && (
              <label className={option(Boolean(choice.imageCreation))}>
                <input
                  type="checkbox"
                  checked={Boolean(choice.imageCreation)}
                  onChange={(event) => onChange({ imageCreation: event.target.checked })}
                />
                Image creation ({service.imagesPerProduct} × {rupees(service.imagePricePerImage)} per SKU)
              </label>
            )}
          </div>
        )}
        {hasDurations && (
          <label className="block">
            <span className={`${title} block`}>Duration</span>
            <select value={choice.months} onChange={(e) => onChange({ months: Number(e.target.value) })} className="h-11 w-full rounded-lg border border-line bg-field px-3 text-sm text-ink">
              {service.durations.map((d) => <option key={d.id} value={d.months}>{d.label}</option>)}
            </select>
          </label>
        )}
      </div>
      {service.pricingModel === "SALES_BAND" && price == null && (
        <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-ink">
          An Admin must enter the seller&apos;s combined monthly sales to calculate this fee.
        </p>
      )}
      <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-ink">
        Estimated price: <b>{price == null ? quoteRequired ? "Quote required" : "Select options to calculate" : rupees(price)}</b>
      </p>
    </section>
  );
}
