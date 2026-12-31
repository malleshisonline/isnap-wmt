import { z } from "zod";
import { optionalQuery } from "../../admin/master-data/catalogue.shared.js";
import { SELLER_STATUSES } from "./tasks.service.js";

export const listServiceTasksSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  status: optionalQuery(z.enum(SELLER_STATUSES)),
});
