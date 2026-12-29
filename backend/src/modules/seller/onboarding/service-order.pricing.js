// Prices one chosen service. Pure functions: no database access.
// Money is in paise. BigInt is used so large quantities never lose precision.
import AppError from "../../../utils/ApiError.js";

const invalid = (service, message) => {
  throw new AppError(400, `${service.name}: ${message}`);
};

const gstOn = (amount, rateBps) => (amount * BigInt(rateBps) + 5000n) / 10000n;

const charge = ({ type, description, unitAmount, quantity = 1, gstRateBps, marketplaceId = null }) => {
  const amount = BigInt(unitAmount) * BigInt(quantity);
  return {
    type,
    description,
    marketplaceId,
    unitAmount,
    quantity,
    amount,
    gstRateBps,
    gstAmount: gstOn(amount, gstRateBps),
  };
};

/**
 * marketplaces: [{ id, name, segmentId, skuCount }] already checked as available for the service.
 * Returns the money lines and commission slabs to freeze on the order.
 */
export function priceSelection(service, plan, marketplaces) {
  const perSku = plan.basis === "PER_SKU";

  if (service.needsMarketplaces && !marketplaces.length) invalid(service, "choose at least one marketplace.");
  if (!service.needsMarketplaces && marketplaces.length) invalid(service, "marketplaces do not apply to this service.");
  for (const { name, skuCount } of marketplaces) {
    if (perSku && skuCount == null) invalid(service, `enter the number of SKUs for ${name}.`);
    if (!perSku && skuCount != null) invalid(service, "SKU count does not apply to this plan.");
  }

  const defaultRate = plan.rates.find((rate) => rate.segmentId === null);
  const type = plan.billingCycle; // ONE_TIME or MONTHLY, same names as ChargeType
  const charges = [];
  let commissionSlabs = [];

  if (plan.basis === "GMV_COMMISSION") {
    // Commission depends on future sales, so only the agreed slabs are kept, never an amount
    if (!plan.commissionSlabs.length) invalid(service, "commission rates are not configured.");
    commissionSlabs = plan.commissionSlabs.map(({ minMonthlyGmv, commissionBps }) => ({
      minMonthlyGmv,
      commissionBps,
    }));
  } else if (plan.basis === "FLAT") {
    if (!defaultRate) invalid(service, "the price is not configured.");
    charges.push(charge({
      type,
      description: service.name,
      unitAmount: defaultRate.unitAmount,
      gstRateBps: service.gstRateBps,
    }));
  } else {
    if (!marketplaces.length) invalid(service, "the price is not configured.");
    for (const { id, name, segmentId, skuCount } of marketplaces) {
      const rate = plan.rates.find((item) => item.segmentId === segmentId) ?? defaultRate;
      if (!rate) invalid(service, `the price for ${name} is not configured.`);
      charges.push(charge({
        type,
        description: `${service.name} - ${name}`,
        marketplaceId: id,
        unitAmount: rate.unitAmount,
        quantity: perSku ? skuCount : 1,
        gstRateBps: service.gstRateBps,
      }));
    }
  }

  if (plan.depositAmount) {
    charges.push(charge({
      type: "REFUNDABLE_DEPOSIT",
      description: `${service.name} - refundable deposit`,
      unitAmount: plan.depositAmount,
      gstRateBps: 0,
    }));
  }
  return { charges, commissionSlabs };
}

const sum = (charges, type) => {
  const lines = charges.filter((line) => line.type === type);
  const amount = lines.reduce((total, line) => total + line.amount, 0n);
  const gst = lines.reduce((total, line) => total + line.gstAmount, 0n);
  return { amount: Number(amount), gst: Number(gst), total: Number(amount + gst) };
};

// items: [{ termMonths, charges, commissionSlabs }]
export function summarise(items) {
  const charges = items.flatMap((item) => item.charges);
  const oneTime = sum(charges, "ONE_TIME");
  const refundableDeposit = sum(charges, "REFUNDABLE_DEPOSIT").total;
  const recurringValue = items.reduce(
    (total, item) => total + sum(item.charges, "MONTHLY").total * (item.termMonths ?? 1),
    0,
  );

  return {
    oneTime,
    monthly: sum(charges, "MONTHLY"),
    refundableDeposit,
    payableNow: oneTime.total + refundableDeposit,
    // Known fees over the full term. Excludes the deposit and any commission.
    fixedContractValue: oneTime.total + recurringValue,
    hasCommission: items.some((item) => item.commissionSlabs.length > 0),
  };
}
