const fail = (message) => {
  throw Object.assign(new Error(message), { status: 400 });
};

const paise = (rupees) => Math.round(Number(rupees) * 100);

export function checkServiceRules(input) {
  const { pricingModel } = input;
  const needsMarketplaces = pricingModel === "MARKETPLACE" || Boolean(input.needsMarketplaces);
  const marketplaceIds = needsMarketplaces ? [...new Set(input.marketplaceIds ?? [])] : [];
  if (needsMarketplaces && !marketplaceIds.length) {
    fail("Choose at least one marketplace for this service.");
  }

  const marketplacePrices = (input.marketplacePrices ?? []).map((item) => ({
    marketplaceId: item.marketplaceId,
    price: item.price,
  }));
  if (pricingModel === "MARKETPLACE") {
    if (new Set(marketplacePrices.map((item) => item.marketplaceId)).size !== marketplacePrices.length) {
      fail("Each marketplace can have only one price.");
    }
    if (
      marketplacePrices.length !== marketplaceIds.length ||
      marketplaceIds.some((id) => !marketplacePrices.some((item) => item.marketplaceId === id && item.price != null))
    ) {
      fail("Enter a price for every selected marketplace.");
    }
  }

  let fromPrice = null;
  let tiers = (input.priceTiers ?? []).map((tier) => ({ ...tier, label: (tier.label ?? "").trim() }));
  if (pricingModel === "QUOTE") {
    if (input.fromPrice == null) fail('Enter the "from" price.');
    fromPrice = input.fromPrice;
    tiers = [];
  } else if (pricingModel === "FIXED") {
    if (tiers.length !== 1) fail("A fixed-price service needs exactly one price.");
    if (tiers[0].basePrice == null) fail("Enter the price.");
    tiers = [{ ...tiers[0], label: tiers[0].label || "Standard", minProducts: null, maxProducts: null, isCustomQuote: false }];
  } else if (pricingModel === "TIERED") {
    if (!tiers.length) fail("Add at least one price tier.");
    tiers = [...tiers].sort((a, b) => (a.minProducts ?? -1) - (b.minProducts ?? -1));

    tiers.forEach((tier, index) => {
      const name = tier.label ? `Tier "${tier.label}"` : `Tier ${index + 1}`;
      if (!tier.label) fail(`${name}: enter a label.`);
      if (tier.minProducts == null) fail(`${name}: enter the starting number of products.`);
      if (tier.maxProducts != null && tier.maxProducts < tier.minProducts) {
        fail(`${name}: the upper limit can't be below the starting number.`);
      }
      if (tier.maxProducts == null && index < tiers.length - 1) {
        fail(`${name}: only the last tier can have no upper limit.`);
      }
      if (!tier.isCustomQuote && tier.basePrice == null) {
        fail(`${name}: enter the price, or mark it as a custom quote.`);
      }
      if (index > 0 && tier.minProducts !== tiers[index - 1].maxProducts + 1) {
        fail(`${name} should start at ${tiers[index - 1].maxProducts + 1}, right after the previous tier ends.`);
      }
    });

    if (new Set(tiers.map((tier) => tier.label.toLowerCase())).size !== tiers.length) {
      fail("Two tiers have the same label.");
    }
    tiers = tiers.map((tier) => (tier.isCustomQuote ? { ...tier, basePrice: null } : tier));
  } else {
    tiers = [];
  }

  let unitPrice = null;
  let imagePricePerImage = null;
  let imagesPerProduct = null;
  if (pricingModel === "PER_PRODUCT") {
    if (input.unitPrice == null) fail("Enter the price per product.");
    unitPrice = input.unitPrice;
    imagePricePerImage = input.imagePricePerImage ?? null;
    imagesPerProduct = input.imagesPerProduct ?? null;
    if ((imagePricePerImage == null) !== (imagesPerProduct == null)) {
      fail("Enter both the image price and images per product, or leave both blank.");
    }
  }

  let salesBands = [];
  if (pricingModel === "SALES_BAND") {
    if (!input.salesBands?.length) fail("Add at least one monthly sales band.");
    salesBands = input.salesBands
      .map((band) => ({
        label: band.label.trim(),
        minSales: band.minSales == null ? null : BigInt(paise(band.minSales)),
        maxSales: band.maxSales == null ? null : BigInt(paise(band.maxSales)),
        commissionBps: Math.round(Number(band.commissionPercent) * 100),
      }))
      .sort((a, b) => a.minSales < b.minSales ? -1 : a.minSales > b.minSales ? 1 : 0);

    salesBands.forEach((band, index) => {
      if (!band.label || band.minSales == null) fail(`Sales band ${index + 1}: enter a label and minimum.`);
      if (band.maxSales != null && band.maxSales < band.minSales) {
        fail(`Sales band "${band.label}": maximum must be at least the minimum.`);
      }
      if (band.maxSales == null && index < salesBands.length - 1) {
        fail(`Sales band "${band.label}": only the final band can have no maximum.`);
      }
      if (index === 0 && band.minSales !== 0n) fail("The first sales band must start at ₹0.");
      if (index > 0 && band.minSales !== salesBands[index - 1].maxSales + 1n) {
        fail(`Sales band "${band.label}" must begin one paise after the previous band ends.`);
      }
    });
    if (salesBands[salesBands.length - 1].maxSales != null) {
      fail("The final sales band must have no maximum.");
    }
  }

  const cleanedMarketplaces = marketplaceIds.map((marketplaceId) => ({
    marketplaceId,
    price: pricingModel === "MARKETPLACE"
      ? marketplacePrices.find((item) => item.marketplaceId === marketplaceId).price
      : null,
  }));

  const durations = (input.durations ?? []).map((duration) => ({
    ...duration,
    label: duration.label?.trim() || `${duration.months} Month${duration.months === 1 ? "" : "s"}`,
  }));
  if (new Set(durations.map((duration) => duration.months)).size !== durations.length) {
    fail("Each duration can be added only once.");
  }
  const defaults = durations.filter((duration) => duration.isDefault).length;
  if (defaults > 1) fail("Only one duration can be the default.");
  if (durations.length && defaults === 0) durations[0].isDefault = true;
  durations.sort((a, b) => a.months - b.months);

  return {
    fromPrice,
    marketplaceIds,
    marketplacePrices: cleanedMarketplaces,
    priceTiers: tiers.map((tier, index) => ({
      ...tier,
      extraMarketplacePrice: needsMarketplaces ? tier.extraMarketplacePrice ?? 0 : 0,
      sortOrder: index,
    })),
    durations: ["FIXED", "TIERED"].includes(pricingModel) ? durations : [],
    unitPrice,
    imagePricePerImage,
    imagesPerProduct,
    salesBands,
    needsMarketplaces,
  };
}
