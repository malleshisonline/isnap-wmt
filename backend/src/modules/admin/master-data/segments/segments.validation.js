import { z } from "zod";
import { text, code, sortOrder, listQueryShape, requireFields } from "../catalogue.shared.js";

const fields = {
  name: text("Segment name"),
  code: code("Segment code"),
  sortOrder: sortOrder.optional(),
};

export const createSegmentSchema = z.object(fields).strict();

export const updateSegmentSchema = z
  .object(fields)
  .partial()
  .strict()
  .refine(requireFields, { message: "Provide at least one field to update" });

export const listSegmentsQuerySchema = z.object(listQueryShape);
