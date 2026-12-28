export const startingPrice = ({ pricingModel, fromPrice, priceTiers = [], marketplaces = [], unitPrice }) => {
  if (pricingModel === "QUOTE") return fromPrice == null ? null : Number(fromPrice) / 100;
  if (pricingModel === "PER_PRODUCT") return unitPrice == null ? null : Number(unitPrice) / 100;
  if (pricingModel === "MARKETPLACE") {
    const prices = marketplaces.map((item) => item.price).filter((price) => price != null);
    return prices.length ? Math.min(...prices) / 100 : null;
  }
  const prices = priceTiers
    .filter((tier) => !tier.isCustomQuote && tier.basePrice != null)
    .map((tier) => Number(tier.basePrice) / 100);
  return prices.length ? Math.min(...prices) : null;
};

const invalid = (message) => {
  throw Object.assign(new Error(message), { status: 400 });
};

const marketplaceLink = (service, id) =>
  service.marketplaces.find((item) => (item.marketplaceId ?? item.id) === id);

export const calculatePrice = (
  service,
  { tierId, marketplaceIds = [], productCount, imageCreation = false, durationMonths, salesAmount } = {},
) => {
  if (service.pricingModel === "QUOTE") return { price: null, needsQuote: true };

  const selectedIds = [...new Set(marketplaceIds)];
  if (service.needsMarketplaces && !selectedIds.length) invalid("Choose at least one marketplace.");

  if (service.pricingModel === "MARKETPLACE") {
    let total = 0;
    for (const id of selectedIds) {
      const link = marketplaceLink(service, id);
      if (!link) invalid("A selected marketplace is not offered for this service.");
      if (link.price == null) invalid("A price is missing for one of the selected marketplaces.");
      total += Number(link.price);
    }
    return { price: total, needsQuote: false };
  }

  if (service.pricingModel === "PER_PRODUCT") {
    if (!Number.isInteger(productCount) || productCount < 1) invalid("Enter the number of products.");
    const marketplaceCount = service.needsMarketplaces ? selectedIds.length : 1;
    if (service.needsMarketplaces && selectedIds.some((id) => !marketplaceLink(service, id))) {
      invalid("A selected marketplace is not offered for this service.");
    }
    let price = Number(service.unitPrice) * productCount * marketplaceCount;
    if (imageCreation) {
      if (service.imagePricePerImage == null || service.imagesPerProduct == null) {
        invalid("Image creation is not available for this service.");
      }
      price += Number(service.imagePricePerImage) * Number(service.imagesPerProduct) * productCount;
    }
    return { price, needsQuote: false };
  }

  if (service.pricingModel === "SALES_BAND") {
    const monthlySales = typeof salesAmount === "bigint" ? Number(salesAmount) : salesAmount;
    if (!Number.isSafeInteger(monthlySales) || monthlySales < 0) {
      return { price: null, needsQuote: true };
    }
    const band = service.salesBands.find((item) =>
      monthlySales >= Number(item.minSales) &&
      (item.maxSales == null || monthlySales <= Number(item.maxSales)),
    );
    if (!band) invalid("No KAM commission band covers the seller's monthly sales.");
    return {
      price: Math.round((monthlySales * Number(band.commissionBps)) / 10000),
      needsQuote: false,
    };
  }

  const tier = service.priceTiers.find((item) => item.id === tierId) ??
    (service.pricingModel === "FIXED" ? service.priceTiers[0] : null);
  if (!tier) invalid("Choose a product range.");
  if (tier.isCustomQuote || tier.basePrice == null) return { price: null, needsQuote: true };

  const extra = service.needsMarketplaces ? Math.max(selectedIds.length, 1) - 1 : 0;
  const duration = service.durations.find((item) => item.months === durationMonths) ??
    service.durations.find((item) => item.isDefault);
  const factor = duration ? Number(duration.priceFactor) : 1000;
  const base = Number(tier.basePrice) + Number(tier.extraMarketplacePrice) * extra;
  return { price: Math.round((base * factor) / 1000), needsQuote: false };
};
