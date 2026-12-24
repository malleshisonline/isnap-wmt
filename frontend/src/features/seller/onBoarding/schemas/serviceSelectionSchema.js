import { z } from "zod";

// Turn on once your save route accepts marketplaces, product range and duration
const SEND_DETAILS = false;

const item = z
  .object({
    serviceId: z.string(),
    name: z.string(),
    needsMarketplaces: z.boolean(),
    pricingModel: z.string(),
    tierId: z.string().optional(),
    months: z.number().optional(),
    marketplaceIds: z.array(z.string()),
  })
  .superRefine((v, ctx) => {
    const fail = (message) => ctx.addIssue({ code: "custom", message: `${v.name}: ${message}` });
    if (v.needsMarketplaces && !v.marketplaceIds.length) fail("choose at least one marketplace.");
    if (v.pricingModel === "TIERED" && !v.tierId) fail("choose a product range.");
  });

export const selectionSchema = z.array(item).min(1, "Select at least one service.");

export const defaultChoice = (service) => ({
  tierId: service.priceTiers[0]?.id,
  months: (service.durations.find((d) => d.isDefault) ?? service.durations[0])?.months,
  marketplaceIds: [],
});

// An estimate for the screen only. The server must calculate the real price.
export const estimate = (service, choice) => {
  if (service.pricingModel === "QUOTE") return null;
  const tier = service.pricingModel === "FIXED"
    ? service.priceTiers[0]
    : service.priceTiers.find((t) => t.id === choice.tierId);
  if (!tier || tier.isCustomQuote || tier.basePrice == null) return null;

  const extra = service.needsMarketplaces ? Math.max(choice.marketplaceIds.length, 1) - 1 : 0;
  const factor = service.durations.find((d) => d.months === choice.months)?.priceFactor ?? 1;
  return Math.round((Number(tier.basePrice) + Number(tier.extraMarketplacePrice) * extra) * Number(factor) * 100) / 100;
};

export const toPayload = (items) => ({
  selectedServicesid: items.map((i) => i.serviceId),
  ...(SEND_DETAILS && {
    selections: items.map(({ serviceId, tierId, months, marketplaceIds }) => ({
      serviceId, tierId, durationMonths: months, marketplaceIds,
    })),
  }),
});

export const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;
