// Catalogue rules. Pure functions: no database access. Money is in paise.
import { httpError } from "../catalogue.shared.js";

const fail = (message) => {
  throw httpError(400, message);
};

const PER_MARKETPLACE_BASES = ["PER_MARKETPLACE", "PER_SKU"];

/** Checks one plan and returns it cleaned up, with only the rates or slabs its type uses. */
export function checkPlan(input) {
  const { rates = [], commissionSlabs = [], ...plan } = input;
  const commission = plan.basis === "GMV_COMMISSION";

  if (commission && plan.billingCycle !== "MONTHLY") {
    fail("A commission plan is always billed monthly.");
  }
  if (plan.billingCycle === "MONTHLY" && !plan.termMonths) {
    fail("Enter the term in months for a monthly plan.");
  }

  const cleaned = {
    ...plan,
    termMonths: plan.billingCycle === "MONTHLY" ? plan.termMonths : null,
    depositAmount: plan.depositAmount || null,
  };

  if (commission) {
    if (rates.length) fail("A commission plan uses commission slabs, not prices.");
    return { ...cleaned, rates: [], commissionSlabs: checkSlabs(commissionSlabs) };
  }

  if (commissionSlabs.length) fail("Commission slabs apply only to a commission plan.");
  if (!rates.length) fail("Enter at least one price.");
  if (new Set(rates.map((rate) => rate.segmentId)).size !== rates.length) {
    fail("Each segment can have only one price.");
  }
  if (plan.basis === "FLAT" && rates.some((rate) => rate.segmentId !== null)) {
    fail("A flat fee has one price for the whole service, not one per segment.");
  }
  return { ...cleaned, rates, commissionSlabs: [] };
}

// A slab runs until the next one starts. "Above ₹X" is stored as ₹X + 1 paisa.
function checkSlabs(input) {
  if (!input.length) fail("Add at least one commission slab.");
  const slabs = [...input].sort((a, b) => a.minMonthlyGmv - b.minMonthlyGmv);

  if (slabs[0].minMonthlyGmv !== 0) fail("The first commission slab must start at ₹0.");
  if (slabs.some(({ minMonthlyGmv }) => minMonthlyGmv % 100 > 1)) {
    fail("Commission slabs must start at a whole rupee amount.");
  }
  // Compared in rupees, so "from ₹10 lakh" and "above ₹10 lakh" also count as duplicates
  const starts = slabs.map(({ minMonthlyGmv }) => Math.floor(minMonthlyGmv / 100));
  if (new Set(starts).size !== starts.length) {
    fail("Two commission slabs start at the same amount.");
  }
  return slabs;
}

// Segments the seller would actually see for this service
const offeredSegments = (service) => {
  const segments = new Map();
  for (const { marketplace } of service.marketplaces) {
    if (marketplace.status === "ACTIVE" && marketplace.segment.status === "ACTIVE") {
      segments.set(marketplace.segment.id, marketplace.segment.name);
    }
  }
  return segments;
};

/** What still stops a service from being sold, in words for the admin. Empty means ready. */
export function missingForSale(service) {
  const missing = [];
  const segments = offeredSegments(service);
  const plans = service.pricingPlans.filter((plan) => plan.status === "ACTIVE");

  if (service.gstRateBps == null) missing.push("Set the GST %.");
  if (service.needsMarketplaces && !segments.size) missing.push("Tick at least one active marketplace.");
  if (!plans.length) missing.push("Add an active pricing plan.");

  for (const plan of plans) {
    const hasDefault = plan.rates.some((rate) => rate.segmentId === null);

    if (plan.basis === "GMV_COMMISSION") {
      if (!plan.commissionSlabs.length) missing.push(`${plan.name}: add the commission slabs.`);
    } else if (plan.basis === "FLAT") {
      if (!hasDefault) missing.push(`${plan.name}: enter the price.`);
    } else if (PER_MARKETPLACE_BASES.includes(plan.basis) && !service.needsMarketplaces) {
      missing.push(`${plan.name}: this plan is priced per marketplace, but the service does not use marketplaces.`);
    } else if (!hasDefault) {
      const unpriced = [...segments]
        .filter(([id]) => !plan.rates.some((rate) => rate.segmentId === id))
        .map(([, name]) => name);
      if (unpriced.length) missing.push(`${plan.name}: enter a price for ${unpriced.join(", ")}.`);
    }
  }
  return missing;
}
