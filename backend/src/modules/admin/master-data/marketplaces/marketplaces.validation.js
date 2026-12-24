import { z } from "zod";
import {
  text, code, nullable, sortOrder, listQueryShape, optionalQuery, requireFields,
} from "../catalogue.shared.js";

export const MARKETPLACE_TYPES = ["ECOMMERCE", "QUICK_COMMERCE"];

const fields = {
  name: text("Marketplace name"),
  code: code("Marketplace code"),
  type: z.enum(MARKETPLACE_TYPES),
  logoUrl: nullable(z.string().trim().url("Logo URL is invalid")).optional(),
  logoPublicId: nullable(z.string().trim()).optional(),
  sortOrder: sortOrder.optional(),
};

export const createMarketplaceSchema = z.object(fields).strict();

export const updateMarketplaceSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine(requireFields, { message: "Provide at least one field to update" });

export const listMarketplacesQuerySchema = z.object({
  ...listQueryShape,
  type: optionalQuery(z.enum(MARKETPLACE_TYPES)),
});
