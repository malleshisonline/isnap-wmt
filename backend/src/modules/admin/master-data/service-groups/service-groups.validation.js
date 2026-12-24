import { z } from "zod";
import { text, nullable, sortOrder, listQueryShape, requireFields } from "../catalogue.shared.js";

const fields = {
  name: text("Group name"),
  description: nullable(z.string().trim()).optional(),
  sortOrder: sortOrder.optional(),
};

export const createGroupSchema = z.object(fields).strict();

export const updateGroupSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine(requireFields, { message: "Provide at least one field to update" });

export const listGroupsQuerySchema = z.object(listQueryShape);
