import { z } from "zod";
import {
  text, code, nullable, paise, sortOrder, listQueryShape, optionalQuery, requireFields,
} from "../catalogue.shared.js";

// No defaults here, so a partial update never overwrites saved values
const fields = {
  name: text("Service name"),
  serviceCode: code("Service code"),
  description: nullable(z.string().trim()).optional(),
  conditions: nullable(z.string().trim()).optional(),
  inclusions: z.array(text("Inclusion").max(200, "Keep each inclusion under 200 characters")).max(50).optional(),
  turnaround: nullable(z.string().trim().max(200)).optional(),
  gstRateBps: z.number().int().min(0).max(10_000, "GST must be between 0% and 100%").nullable().optional(),
  groupId: text("Service group"),
  departmentId: text("Department"),
  sortOrder: sortOrder.optional(),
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
});

export const serviceMarketplacesSchema = z
  .object({
    needsMarketplaces: z.boolean(),
    marketplaceIds: z.array(text("Marketplace")).max(500),
  })
  .strict();

export const pricePreviewSchema = z
  .object({
    pricingPlanId: text("Pricing plan"),
    marketplaces: z
      .array(
        z.object({
          marketplaceId: text("Marketplace"),
          skuCount: z.number().int().min(1).max(100_000).optional(),
        }).strict(),
      )
      .max(500)
      .default([]),
  })
  .strict();

// ---- Pricing plans ----

const planFields = {
  code: code("Plan code"),
  name: text("Plan name"),
  description: nullable(z.string().trim()).optional(),
  basis: z.enum(["FLAT", "PER_MARKETPLACE", "PER_SKU", "GMV_COMMISSION"]),
  billingCycle: z.enum(["ONE_TIME", "MONTHLY"]),
  termMonths: z.number().int().min(1).max(120).nullable().optional(),
  depositAmount: paise("Deposit").nullable().optional(),
  sortOrder: sortOrder.optional(),
  rates: z
    .array(
      z.object({
        segmentId: text("Segment").nullable(), // null = default price for every other segment
        unitAmount: paise("Price"),
        turnaround: nullable(z.string().trim().max(200)).optional(),
      }).strict(),
    )
    .max(100)
    .optional(),
  commissionSlabs: z
    .array(
      z.object({
        minMonthlyGmv: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
        commissionBps: z.number().int().min(0).max(10_000, "Commission must be between 0% and 100%"),
      }).strict(),
    )
    .max(50)
    .optional(),
};

// The whole plan is sent every time, so its prices are always checked together
export const planSchema = z.object(planFields).strict();
