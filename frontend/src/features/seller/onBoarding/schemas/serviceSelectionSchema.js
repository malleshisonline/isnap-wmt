// Rules for the service selection screen. Money from the API is in paise, before GST.
// Totals here are only a preview: the server calculates the real price when the seller saves.
//
// A choice is { planId, marketplaceIds, skuCounts: { [marketplaceId]: "100" }, selected }.
// `selected` is used only by services that have no marketplaces.

const MAX_SKUS = 100_000; // same limit as the API

export const rupees = (value) =>
  `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const formatPaise = (paise) => rupees(paise / 100);

const emptyChoice = { planId: undefined, marketplaceIds: [], skuCounts: {}, selected: false };

export const isSelected = (service, choice) =>
  service.needsMarketplaces ? choice.marketplaceIds.length > 0 : choice.selected;

export const planOf = (service, choice) =>
  service.pricingPlans.find((plan) => plan.id === choice.planId);

export const allMarketplaces = (service) => service.segments.flatMap((segment) => segment.marketplaces);

// Drops saved ids that are no longer offered, and picks the plan when there is only one
export const readChoice = (service, saved) => {
  const choice = { ...emptyChoice, ...saved };
  const offered = new Set(allMarketplaces(service).map((marketplace) => marketplace.id));
  const plans = service.pricingPlans;
  const plan = plans.find((item) => item.id === choice.planId) ?? (plans.length === 1 ? plans[0] : undefined);
  return {
    ...choice,
    planId: plan?.id,
    marketplaceIds: choice.marketplaceIds.filter((id) => offered.has(id)),
  };
};

const validSkuCount = (value) =>
  /^\d+$/.test(value ?? "") && Number(value) >= 1 && Number(value) <= MAX_SKUS ? Number(value) : null;

// The money lines for one service. A line with an unfinished SKU count has amount null.
export const linesFor = (service, choice) => {
  const plan = planOf(service, choice);
  if (!plan || !isSelected(service, choice)) return [];

  const line = (key, label, unitAmount, quantity = 1) => ({
    key,
    label,
    unitAmount,
    quantity,
    type: plan.billingCycle,
    amount: quantity == null ? null : unitAmount * quantity,
    gst: quantity == null ? 0 : Math.round((unitAmount * quantity * service.gstRateBps) / 10_000),
  });
  const lines = [];

  if (plan.basis === "FLAT") {
    const rate = plan.rates.find((item) => item.segmentId === null) ?? plan.rates[0];
    if (rate) lines.push(line(service.id, service.name, rate.unitAmount));
  } else if (plan.basis !== "GMV_COMMISSION") {
    for (const segment of service.segments) {
      const rate = plan.rates.find((item) => item.segmentId === segment.id);
      for (const { id, name } of segment.marketplaces) {
        if (!rate || !choice.marketplaceIds.includes(id)) continue;
        const quantity = plan.basis === "PER_SKU" ? validSkuCount(choice.skuCounts[id]) : 1;
        lines.push(line(id, name, rate.unitAmount, quantity));
      }
    }
  }

  if (plan.depositAmount) {
    lines.push({
      key: "deposit",
      label: "Refundable deposit",
      type: "REFUNDABLE_DEPOSIT",
      unitAmount: plan.depositAmount,
      quantity: 1,
      amount: plan.depositAmount,
      gst: 0,
    });
  }
  return lines;
};

export const totalsOf = (lines) => {
  const sum = (type) =>
    lines.filter((line) => line.type === type).reduce(
      (total, line) => ({ amount: total.amount + (line.amount ?? 0), gst: total.gst + line.gst }),
      { amount: 0, gst: 0 },
    );
  const oneTime = sum("ONE_TIME");
  const deposit = sum("REFUNDABLE_DEPOSIT").amount;
  return {
    oneTime,
    monthly: sum("MONTHLY"),
    deposit,
    payableNow: oneTime.amount + oneTime.gst + deposit,
  };
};

// The first problem with a selected service, or null
export const problemWith = (service, choice) => {
  if (!isSelected(service, choice)) return null;
  const plan = planOf(service, choice);
  if (!plan) return "Choose a pricing option.";
  if (plan.basis === "PER_SKU") {
    const missing = allMarketplaces(service).find(
      ({ id }) => choice.marketplaceIds.includes(id) && validSkuCount(choice.skuCounts[id]) == null,
    );
    if (missing) return `Enter the number of SKUs for ${missing.name} (1 to ${MAX_SKUS.toLocaleString("en-IN")}).`;
  }
  return null;
};

export const toPayload = (selected) => ({
  selections: selected.map(({ service, choice }) => ({
    serviceId: service.id,
    pricingPlanId: choice.planId,
    marketplaces: choice.marketplaceIds.map((marketplaceId) => ({
      marketplaceId,
      ...(planOf(service, choice).basis === "PER_SKU" && {
        skuCount: validSkuCount(choice.skuCounts[marketplaceId]),
      }),
    })),
  })),
});

// ---- Text ----

// 100000000 paise -> "₹10 lakh"
const shortAmount = (paise) => {
  const value = Math.floor(paise / 100);
  if (value >= 10_000_000) return `${rupees(value / 10_000_000)} crore`;
  if (value >= 100_000) return `${rupees(value / 100_000)} lakh`;
  return rupees(value);
};

// A slab runs until the next one starts. A start of "₹3 crore + 1 paisa" means "above ₹3 crore".
export const slabLabel = (slabs, index) => {
  const from = slabs[index].minMonthlyGmv;
  const next = slabs[index + 1]?.minMonthlyGmv;
  const startsAbove = from % 100 === 1;
  if (next == null) return startsAbove ? `Above ${shortAmount(from)}` : `${shortAmount(from)} and above`;
  const upTo = next % 100 === 1 ? `up to ${shortAmount(next)}` : `below ${shortAmount(next)}`;
  if (from === 0) return upTo[0].toUpperCase() + upTo.slice(1);
  return `${startsAbove ? "Above " : ""}${shortAmount(from)} to ${upTo.replace(/^up to /, "")}`;
};

export const termLabel = (months) =>
  months % 12 === 0 && months > 12 ? `${months / 12}-year term` : `${months}-month term`;

const UNIT = { FLAT: "", PER_MARKETPLACE: " per marketplace", PER_SKU: " per SKU, per marketplace" };

export const planPrice = (plan) => {
  if (plan.basis === "GMV_COMMISSION") {
    const rates = plan.commissionSlabs.map((slab) => slab.commissionBps / 100);
    return rates.length ? `${Math.min(...rates)}% to ${Math.max(...rates)}% of monthly sales` : "Commission";
  }
  const amounts = plan.rates.map((rate) => rate.unitAmount);
  if (!amounts.length) return "Price not available";
  const [low, high] = [Math.min(...amounts), Math.max(...amounts)];
  const price = low === high ? formatPaise(low) : `${formatPaise(low)} to ${formatPaise(high)}`;
  return `${price}${UNIT[plan.basis]}`;
};

export const billingLabel = (plan) => (plan.billingCycle === "MONTHLY" ? "Billed monthly" : "One-time");
