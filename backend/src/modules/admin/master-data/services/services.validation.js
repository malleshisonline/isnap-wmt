import { z } from "zod";
import {
  text, code, nullable, money, sortOrder, listQueryShape, optionalQuery, requireFields,
} from "../catalogue.shared.js";

const PRICING_MODELS = ["FIXED", "TIERED", "QUOTE"];
const productCount = nullable(z.coerce.number().int().min(1));

const tier = z
  .object({
    label: z.string().trim().optional(),
    minProducts: productCount.optional(),
    maxProducts: productCount.optional(),
    basePrice: money.optional(),
    extraMarketplacePrice: money.optional(),
    isCustomQuote: z.boolean().default(false),
  })
  .strict();

const duration = z
  .object({
    months: z.coerce.number().int().min(1).max(120),
    label: z.string().trim().optional(),
    priceFactor: z.coerce.number().positive().max(999).default(1),
    isDefault: z.boolean().default(false),
  })
  .strict();

// No defaults at this level, so a partial update never overwrites saved values
const fields = {
  name: text("Service name"),
  serviceCode: code("Service code"),
  description: nullable(z.string().trim()).optional(),
  groupId: text("Service group"),
  departmentId: text("Department"),
  sortOrder: sortOrder.optional(),
  pricingModel: z.enum(PRICING_MODELS),
  fromPrice: money.optional(),
  needsMarketplaces: z.boolean().optional(),
  marketplaceIds: z.array(text("Marketplace")).optional(),
  priceTiers: z.array(tier).max(20).optional(),
  durations: z.array(duration).max(12).optional(),
};

export const createServiceSchema = z.object(fields).strict();

export const updateServiceSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine(requireFields, { message: "Provide at least one field to update" });

export const listServicesQuerySchema = z.object({
  ...listQueryShape,
  departmentId: optionalQuery(z.string()),
  groupId: optionalQuery(z.string()),
  pricingModel: optionalQuery(z.enum(PRICING_MODELS)),
});

export const pricePreviewSchema = z
  .object({
    tierId: z.string().trim().optional(),
    marketplaceIds: z.array(text("Marketplace")).default([]),
    durationMonths: z.coerce.number().int().positive().optional(),
  })
  .strict();
