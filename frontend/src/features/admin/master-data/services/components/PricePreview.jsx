import { useState } from "react";
import { previewServicePrice } from "../api/servicesApi";

export default function PricePreview({ service }) {
  const [tierId, setTierId] = useState(service.priceTiers?.[0]?.id ?? "");
  const [durationMonths, setDurationMonths] = useState(
    service.durations?.find((duration) => duration.isDefault)?.months ??
    service.durations?.[0]?.months ??
    "",
  );
  const [marketplaceIds, setMarketplaceIds] = useState(
    service.marketplaces?.map((marketplace) => marketplace.id) ?? [],
  );
  const [productCount, setProductCount] = useState(1);
  const [imageCreation, setImageCreation] = useState(false);
  const [salesAmount, setSalesAmount] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const data = await previewServicePrice({
        id: service.id,
        payload: {
          tierId: tierId || undefined,
          durationMonths: durationMonths ? Number(durationMonths) : undefined,
          marketplaceIds,
          productCount: Number(productCount),
          imageCreation,
          salesAmount: salesAmount === "" ? undefined : Number(salesAmount),
        },
      });
      setResult(data);
    } catch (requestError) {
      setError(requestError?.response?.data?.message ?? "Couldn't calculate the price.");
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {service.pricingModel === "TIERED" && (
        <label className="block text-sm">
          <span className="mb-2 block font-medium text-ink">Product tier</span>
          <select value={tierId} onChange={(event) => setTierId(event.target.value)} className="h-12 w-full rounded-lg border border-line bg-field px-3">
            <option value="">Select tier</option>
            {service.priceTiers?.map((tier) => (
              <option key={tier.id} value={tier.id}>{tier.label}</option>
            ))}
          </select>
        </label>
      )}
      {service.needsMarketplaces && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-ink">Marketplaces</legend>
          <div className="space-y-2">
            {service.marketplaces?.map((marketplace) => (
              <label key={marketplace.id} className="flex items-center gap-2 text-sm text-ink">
                <input
                  type="checkbox"
                  checked={marketplaceIds.includes(marketplace.id)}
                  onChange={(event) => setMarketplaceIds((current) =>
                    event.target.checked
                      ? [...current, marketplace.id]
                      : current.filter((id) => id !== marketplace.id),
                  )}
                />
                {marketplace.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {service.durations?.length > 0 && (
        <label className="block text-sm">
          <span className="mb-2 block font-medium text-ink">Duration</span>
          <select value={durationMonths} onChange={(event) => setDurationMonths(event.target.value)} className="h-12 w-full rounded-lg border border-line bg-field px-3">
            {service.durations.map((duration) => (
              <option key={duration.months} value={duration.months}>{duration.label}</option>
            ))}
          </select>
        </label>
      )}
      {service.pricingModel === "PER_PRODUCT" && (
        <>
          <label className="block text-sm">
            <span className="mb-2 block font-medium text-ink">Product / SKU count</span>
            <input type="number" min="1" step="1" value={productCount} onChange={(event) => setProductCount(event.target.value)} className="h-12 w-full rounded-lg border border-line bg-field px-3" />
          </label>
          {service.imagePricePerImage != null && (
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={imageCreation} onChange={(event) => setImageCreation(event.target.checked)} />
              Include image creation ({service.imagesPerProduct} images per SKU)
            </label>
          )}
        </>
      )}
      {service.pricingModel === "SALES_BAND" && (
        <label className="block text-sm">
          <span className="mb-2 block font-medium text-ink">Combined monthly sales (₹)</span>
          <input type="number" min="0" step="0.01" value={salesAmount} onChange={(event) => setSalesAmount(event.target.value)} className="h-12 w-full rounded-lg border border-line bg-field px-3" />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {result && (
        <p className="rounded-lg bg-green-50 p-4 text-sm font-medium text-green-700">
          {result.needsQuote
            ? "Custom quote required"
            : `Estimated price: ${new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(result.price / 100)}`}
        </p>
      )}
      <button type="submit" className="h-12 w-full rounded-lg bg-[#2fb81b] text-sm font-medium text-white">
        Calculate price
      </button>
    </form>
  );
}
