const fail = (message) => {
  throw Object.assign(new Error(message), { status: 400 });
};

// Checks a whole service setup and returns it cleaned up (ready to save).
// input: { pricingModel, fromPrice, needsMarketplaces, marketplaceIds, priceTiers, durations }
export function checkServiceRules(input) {
  const { pricingModel } = input;

  // ---- marketplaces
  const marketplaceIds = input.needsMarketplaces ? [...new Set(input.marketplaceIds ?? [])] : [];
  if (input.needsMarketplaces && marketplaceIds.length === 0) fail("Choose at least one marketplace for this service.");

  // ---- prices
  let fromPrice = null;
  let tiers = (input.priceTiers ?? []).map((t) => ({ ...t, label: (t.label ?? "").trim() }));

  if (pricingModel === "QUOTE") {
    if (input.fromPrice == null) fail('Enter the "from" price.');
    fromPrice = input.fromPrice;
    tiers = [];
  } else if (pricingModel === "FIXED") {
    if (tiers.length !== 1) fail("A fixed-price service needs exactly one price.");
    if (tiers[0].basePrice == null) fail("Enter the price.");
    tiers = [{ ...tiers[0], label: tiers[0].label || "Standard", minProducts: null, maxProducts: null, isCustomQuote: false }];
  } else {
    if (tiers.length === 0) fail("Add at least one price tier.");
    tiers = [...tiers].sort((a, b) => (a.minProducts ?? -1) - (b.minProducts ?? -1));

    tiers.forEach((t, i) => {
      const name = t.label ? `Tier "${t.label}"` : `Tier ${i + 1}`;
      if (!t.label) fail(`${name}: enter a label.`);
      if (t.minProducts == null) fail(`${name}: enter the starting number of products.`);
      if (t.maxProducts != null && t.maxProducts < t.minProducts) fail(`${name}: the upper limit can't be below the starting number.`);
      if (t.maxProducts == null && i < tiers.length - 1) fail(`${name}: only the last tier can have no upper limit.`);
      if (!t.isCustomQuote && t.basePrice == null) fail(`${name}: enter the price, or mark it as a custom quote.`);
      if (i > 0 && t.minProducts !== tiers[i - 1].maxProducts + 1) {
        fail(`${name} should start at ${tiers[i - 1].maxProducts + 1}, right after the previous tier ends.`);
      }
    });

    const labels = tiers.map((t) => t.label.toLowerCase());
    if (new Set(labels).size !== labels.length) fail("Two tiers have the same label.");

    tiers = tiers.map((t) => (t.isCustomQuote ? { ...t, basePrice: null } : t));
  }

  tiers = tiers.map((t, i) => ({
    ...t,
    extraMarketplacePrice: input.needsMarketplaces ? t.extraMarketplacePrice ?? 0 : 0,
    sortOrder: i,
  }));

  // ---- durations
  const durations = (input.durations ?? []).map((d) => ({ ...d, label: d.label?.trim() || `${d.months} Month${d.months === 1 ? "" : "s"}` }));
  if (new Set(durations.map((d) => d.months)).size !== durations.length) fail("Each duration can be added only once.");
  const defaults = durations.filter((d) => d.isDefault).length;
  if (defaults > 1) fail("Only one duration can be the default.");
  if (durations.length && defaults === 0) durations[0].isDefault = true;
  durations.sort((a, b) => a.months - b.months);

  return { fromPrice, marketplaceIds, priceTiers: tiers, durations };
}
