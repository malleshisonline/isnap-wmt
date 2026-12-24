// What the admin list and the seller cards show as "From ₹x".
export const startingPrice = ({ pricingModel, fromPrice, priceTiers = [] }) => {
  if (pricingModel === "QUOTE") return fromPrice == null ? null : Number(fromPrice) / 100;
  const prices = priceTiers.filter((t) => !t.isCustomQuote && t.basePrice != null).map((t) => Number(t.basePrice) / 100);
  return prices.length ? Math.min(...prices) : null;
};

// price = (basePrice + extraMarketplacePrice × (marketplaces − 1)) × duration.priceFactor
// -> { price: integer paise | null, needsQuote: boolean }
export const calculatePrice = (service, { tierId, marketplaceCount = 1, durationMonths } = {}) => {
  if (service.pricingModel === "QUOTE") return { price: null, needsQuote: true };

  const tier = service.priceTiers.find((t) => t.id === tierId) ?? (service.pricingModel === "FIXED" ? service.priceTiers[0] : null);
  if (!tier) throw Object.assign(new Error("Choose a product range."), { status: 400 });
  if (tier.isCustomQuote || tier.basePrice == null) return { price: null, needsQuote: true };

  const extra = service.needsMarketplaces ? Math.max(marketplaceCount, 1) - 1 : 0;
  const duration = service.durations.find((d) => d.months === durationMonths) ?? service.durations.find((d) => d.isDefault);
  const factor = duration ? Number(duration.priceFactor) : 1000;
  const base = Number(tier.basePrice) + Number(tier.extraMarketplacePrice) * extra;
  return { price: Math.round((base * factor) / 1000), needsQuote: false };
};
