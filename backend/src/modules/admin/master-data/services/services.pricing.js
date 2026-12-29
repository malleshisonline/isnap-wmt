// Price preview for the admin, using the same calculation the seller's order uses
import { priceSelection, summarise } from "../../../seller/onboarding/service-order.pricing.js";
import { httpError } from "../catalogue.shared.js";

export function previewSelection(service, { pricingPlanId, marketplaces }) {
  const plan = service.pricingPlans.find((item) => item.id === pricingPlanId);
  if (!plan) throw httpError(400, "Choose a pricing plan of this service.");
  if (service.gstRateBps == null) throw httpError(400, "Set the GST % first.");

  const linked = new Map(service.marketplaces.map(({ marketplace }) => [marketplace.id, marketplace]));
  if (new Set(marketplaces.map((item) => item.marketplaceId)).size !== marketplaces.length) {
    throw httpError(400, "Choose each marketplace only once.");
  }
  const selected = marketplaces.map(({ marketplaceId, skuCount }) => {
    const marketplace = linked.get(marketplaceId);
    if (!marketplace) throw httpError(400, "A selected marketplace is not offered for this service.");
    return { id: marketplace.id, name: marketplace.name, segmentId: marketplace.segment.id, skuCount };
  });

  const { charges, commissionSlabs } = priceSelection(service, plan, selected);
  return {
    // BigInt cannot be sent as JSON
    charges: charges.map((line) => ({
      ...line,
      amount: Number(line.amount),
      gstAmount: Number(line.gstAmount),
    })),
    summary: summarise([{ termMonths: plan.termMonths, charges, commissionSlabs }]),
  };
}
