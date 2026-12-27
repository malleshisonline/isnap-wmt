import { z } from "zod";

const item = z
  .object({
    serviceId: z.string(),
    name: z.string(),
    needsMarketplaces: z.boolean(),
    pricingModel: z.string(),
    tierId: z.string().optional(),
    months: z.number().optional(),
    marketplaceIds: z.array(z.string()),
    productCount: z.number().int().positive().optional(),
    imageCreation: z.boolean(),
    imagePricePerImage: z.number().nullable().optional(),
    imagesPerProduct: z.number().nullable().optional(),
  })
  .superRefine((v, ctx) => {
    const fail = (message) => ctx.addIssue({ code: "custom", message: `${v.name}: ${message}` });
    if (v.needsMarketplaces && !v.marketplaceIds.length) fail("choose at least one marketplace.");
    if (v.pricingModel === "TIERED" && !v.tierId) fail("choose a product range.");
    if (v.pricingModel === "PER_PRODUCT" && !v.productCount) fail("enter the number of products.");
    if (
      v.imageCreation &&
      (v.imagePricePerImage == null || v.imagesPerProduct == null)
    ) fail("image creation is not configured for this service.");
  });

export const selectionSchema = z.array(item).min(1, "Select at least one service.");

export const defaultChoice = (service) => ({
  tierId: service.priceTiers[0]?.id,
  months: (service.durations.find((d) => d.isDefault) ?? service.durations[0])?.months,
  marketplaceIds: [],
  productCount: 1,
  imageCreation: false,
});

// An estimate for the screen only. The server must calculate the real price.
export const estimate = (service, choice) => {
  if (service.pricingModel === "QUOTE") return null;
  if (service.pricingModel === "SALES_BAND") return service.estimatedPrice ?? null;
  if (service.pricingModel === "MARKETPLACE") {
    const prices = choice.marketplaceIds.map((id) =>
      service.marketplaces.find((marketplace) => marketplace.id === id)?.price,
    );
    if (!prices.length || prices.some((price) => price == null)) return null;
    return prices.reduce((sum, price) => sum + Number(price), 0);
  }
  if (service.pricingModel === "PER_PRODUCT") {
    if (!choice.productCount || service.unitPrice == null) return null;
    const marketplaceCount = service.needsMarketplaces ? choice.marketplaceIds.length : 1;
    if (!marketplaceCount) return null;
    let paise = Math.round(Number(service.unitPrice) * 100) * choice.productCount * marketplaceCount;
    if (choice.imageCreation) {
      if (service.imagePricePerImage == null || service.imagesPerProduct == null) return null;
      paise += Math.round(Number(service.imagePricePerImage) * 100) *
        Number(service.imagesPerProduct) * choice.productCount;
    }
    return paise / 100;
  }

  const tier = service.pricingModel === "FIXED"
    ? service.priceTiers[0]
    : service.priceTiers.find((t) => t.id === choice.tierId);
  if (!tier || tier.isCustomQuote || tier.basePrice == null) return null;

  const extra = service.needsMarketplaces ? Math.max(choice.marketplaceIds.length, 1) - 1 : 0;
  const factor = service.durations.find((d) => d.months === choice.months)?.priceFactor ?? 1;
  return Math.round((Number(tier.basePrice) + Number(tier.extraMarketplacePrice) * extra) * Number(factor) * 100) / 100;
};

export const toPayload = (items) => ({
  selections: items.map(({ serviceId, tierId, months, marketplaceIds, productCount, imageCreation }) => ({
    serviceId,
    tierId,
    durationMonths: months,
    marketplaceIds,
    productCount,
    imageCreation,
  })),
});

export const rupees = (value) => `₹${Number(value).toLocaleString("en-IN")}`;
