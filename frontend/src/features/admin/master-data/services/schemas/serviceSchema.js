import { z } from "zod";

const amount = z.string().trim().refine(
  (v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0),
  "Enter an amount of 0 or more.",
);
const whole = z.string().trim().regex(/^\d*$/, "Enter a whole number.");

const tier = z.object({
  label: z.string(),
  minProducts: whole,
  maxProducts: whole,
  basePrice: amount,
  extraMarketplacePrice: amount,
  isCustomQuote: z.boolean(),
});

const marketplacePrice = z.object({
  marketplaceId: z.string(),
  price: amount,
});

const salesBand = z.object({
  label: z.string(),
  minSales: amount,
  maxSales: amount,
  commissionPercent: amount,
});

const duration = z.object({
  months: z.string().regex(/^[1-9]\d*$/, "Enter months."),
  label: z.string(),
  priceFactor: z.string().refine((v) => Number(v) > 0, "Must be above 0."),
  isDefault: z.boolean(),
});

export const serviceSchema = z.object({
  name: z.string().trim().min(1, "Enter the service name."),
  serviceCode: z.string().trim()
    .regex(/^[a-zA-Z0-9_-]{2,20}$/, "2-20 letters, numbers, - or _."),
  groupId: z.string().min(1, "Select a group."),
  teamId: z.string().min(1, "Select a team."),
  description: z.string(),
  sortOrder: whole,
  pricingModel: z.enum(["FIXED", "TIERED", "QUOTE", "MARKETPLACE", "PER_PRODUCT", "SALES_BAND"]),
  fromPrice: amount,
  needsMarketplaces: z.boolean(),
  marketplaceIds: z.array(z.string()),
  marketplacePrices: z.array(marketplacePrice),
  priceTiers: z.array(tier),
  durations: z.array(duration),
  unitPrice: amount,
  imagePricePerImage: amount,
  imagesPerProduct: whole,
  salesBands: z.array(salesBand),
}).superRefine((v, ctx) => {
  const need = (bad, path, message) => bad && ctx.addIssue({ code: "custom", path, message });

  need(v.needsMarketplaces && !v.marketplaceIds.length, ["marketplaceIds"], "Choose at least one marketplace.");
  need(v.pricingModel === "QUOTE" && v.fromPrice === "", ["fromPrice"], "Enter the starting price.");
  need(v.pricingModel === "FIXED" && !v.priceTiers[0]?.basePrice, ["priceTiers", 0, "basePrice"], "Enter the price.");
  if (v.pricingModel === "MARKETPLACE") {
    v.marketplaceIds.forEach((id) => {
      const index = v.marketplacePrices.findIndex((entry) => entry.marketplaceId === id);
      need(index < 0 || v.marketplacePrices[index].price === "", ["marketplacePrices", Math.max(index, 0), "price"], "Enter a price for every selected marketplace.");
    });
  }
  if (v.pricingModel === "PER_PRODUCT") {
    need(v.unitPrice === "", ["unitPrice"], "Enter the price per product.");
    need((v.imagePricePerImage === "") !== (v.imagesPerProduct === ""), ["imagesPerProduct"], "Enter both image fields, or leave both blank.");
  }
  if (v.pricingModel === "TIERED") {
    need(!v.priceTiers.length, ["pricingModel"], "Add at least one price tier.");
    v.priceTiers.forEach((t, i) => {
      need(!t.label.trim(), ["priceTiers", i, "label"], "Enter a label.");
      need(t.minProducts === "", ["priceTiers", i, "minProducts"], "Required.");
      need(!t.isCustomQuote && t.basePrice === "", ["priceTiers", i, "basePrice"], "Enter a price.");
    });
  }
  if (v.pricingModel === "SALES_BAND") {
    need(!v.salesBands.length, ["salesBands"], "Add at least one monthly sales band.");
    v.salesBands.forEach((band, i) => {
      need(!band.label.trim(), ["salesBands", i, "label"], "Enter a band label.");
      need(band.minSales === "", ["salesBands", i, "minSales"], "Enter the minimum sales amount.");
      need(band.commissionPercent === "", ["salesBands", i, "commissionPercent"], "Enter the fee percentage.");
    });
  }
});

export const emptyTier = {
  label: "", minProducts: "", maxProducts: "", basePrice: "", extraMarketplacePrice: "", isCustomQuote: false,
};

export const emptySalesBand = {
  label: "", minSales: "", maxSales: "", commissionPercent: "",
};

export const defaultSalesBands = [
  { label: "Up to ₹10 lakh", minSales: "0", maxSales: "1000000", commissionPercent: "8" },
  { label: "₹10 lakh–₹50 lakh", minSales: "1000000.01", maxSales: "5000000", commissionPercent: "6" },
  { label: "₹50 lakh–₹3 crore", minSales: "5000000.01", maxSales: "30000000", commissionPercent: "4" },
  { label: "Above ₹3 crore", minSales: "30000000.01", maxSales: "", commissionPercent: "2" },
];

export const emptyService = {
  name: "",
  serviceCode: "",
  groupId: "",
  teamId: "",
  description: "",
  sortOrder: "0",
  pricingModel: "FIXED",
  fromPrice: "",
  needsMarketplaces: false,
  marketplaceIds: [],
  marketplacePrices: [],
  priceTiers: [emptyTier],
  durations: [],
  unitPrice: "",
  imagePricePerImage: "",
  imagesPerProduct: "",
  salesBands: [],
};

const str = (v) => (v == null ? "" : String(v));
const num = (v) => (v === "" ? null : Number(v));

export const serviceToPayload = (v) => {
  const tierPrices = (t) => ({
    basePrice: num(t.basePrice),
    extraMarketplacePrice: v.needsMarketplaces ? num(t.extraMarketplacePrice) : null,
  });

  const priceTiers = {
    QUOTE: () => [],
    FIXED: () => [tierPrices(v.priceTiers[0])],
    TIERED: () => v.priceTiers.map((t) => ({
      label: t.label.trim(),
      minProducts: num(t.minProducts),
      maxProducts: num(t.maxProducts),
      isCustomQuote: t.isCustomQuote,
      ...tierPrices(t),
    })),
    MARKETPLACE: () => [],
    PER_PRODUCT: () => [],
    SALES_BAND: () => [],
  }[v.pricingModel]();

  return {
    name: v.name.trim(),
    serviceCode: v.serviceCode.trim().toUpperCase(),
    groupId: v.groupId,
    departmentId: v.teamId,
    description: v.description.trim() || null,
    sortOrder: Number(v.sortOrder || 0),
    pricingModel: v.pricingModel,
    fromPrice: v.pricingModel === "QUOTE" ? num(v.fromPrice) : null,
    needsMarketplaces: v.needsMarketplaces,
    marketplaceIds: v.needsMarketplaces ? v.marketplaceIds : [],
    marketplacePrices: v.pricingModel === "MARKETPLACE"
      ? v.marketplacePrices.filter((entry) => v.marketplaceIds.includes(entry.marketplaceId)).map((entry) => ({
          marketplaceId: entry.marketplaceId,
          price: num(entry.price),
        }))
      : [],
    priceTiers,
    durations: v.pricingModel === "QUOTE" ? [] : v.durations.map((d) => ({
      months: Number(d.months),
      label: d.label.trim(),
      priceFactor: Number(d.priceFactor),
      isDefault: d.isDefault,
    })),
    unitPrice: v.pricingModel === "PER_PRODUCT" ? num(v.unitPrice) : null,
    imagePricePerImage: v.pricingModel === "PER_PRODUCT" ? num(v.imagePricePerImage) : null,
    imagesPerProduct: v.pricingModel === "PER_PRODUCT" ? num(v.imagesPerProduct) : null,
    salesBands: v.pricingModel === "SALES_BAND" ? v.salesBands.map((band) => ({
      label: band.label.trim(),
      minSales: num(band.minSales),
      maxSales: num(band.maxSales),
      commissionPercent: Number(band.commissionPercent),
    })) : [],
  };
};

export const serviceToFormValues = (s) => ({
  name: s.name ?? "",
  serviceCode: s.serviceCode ?? "",
  groupId: s.group?.id ?? "",
  teamId: s.department?.id ?? "",
  description: s.description ?? "",
  sortOrder: str(s.sortOrder ?? 0),
  pricingModel: s.pricingModel ?? "FIXED",
  fromPrice: str(s.fromPrice),
  needsMarketplaces: Boolean(s.needsMarketplaces),
  marketplaceIds: s.marketplaces?.map((m) => m.id) ?? [],
  marketplacePrices: s.marketplaces?.map((m) => ({ marketplaceId: m.id, price: str(m.price) })) ?? [],
  priceTiers: s.priceTiers?.length
    ? s.priceTiers.map((t) => ({
        label: t.label ?? "",
        minProducts: str(t.minProducts),
        maxProducts: str(t.maxProducts),
        basePrice: str(t.basePrice),
        extraMarketplacePrice: str(t.extraMarketplacePrice),
        isCustomQuote: Boolean(t.isCustomQuote),
      }))
    : [emptyTier],
  durations: s.durations?.map((d) => ({
    months: str(d.months), label: d.label, priceFactor: str(d.priceFactor), isDefault: d.isDefault,
  })) ?? [],
  unitPrice: str(s.unitPrice),
  imagePricePerImage: str(s.imagePricePerImage),
  imagesPerProduct: str(s.imagesPerProduct),
  salesBands: s.salesBands?.map((band) => ({
    label: band.label,
    minSales: str(band.minSales),
    maxSales: str(band.maxSales),
    commissionPercent: str(band.commissionPercent),
  })) ?? [],
  // only used to keep inactive, already-linked choices visible while editing
  linkedGroup: s.group,
  linkedMarketplaces: s.marketplaces ?? [],
});
