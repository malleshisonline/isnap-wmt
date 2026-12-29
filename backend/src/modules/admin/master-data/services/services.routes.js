import { Router } from "express";
import * as controller from "./services.controller.js";
import { create as createPlan } from "../plans/plans.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import {
  createServiceSchema,
  updateServiceSchema,
  listServicesQuerySchema,
  pricePreviewSchema,
  serviceMarketplacesSchema,
  planSchema,
} from "./services.validation.js";
import { idParamSchema, statusSchema } from "../catalogue.shared.js";

const router = Router();
const id = validate(idParamSchema, "params");

router.post("/", validate(createServiceSchema), controller.createService);
router.get("/", validate(listServicesQuerySchema, "query"), controller.listServices);
// Must stay above "/:id"
router.get("/options", controller.listServiceOptions);
router.get("/:id", id, controller.getService);
router.patch("/:id", id, validate(updateServiceSchema), controller.updateService);
router.patch("/:id/status", id, validate(statusSchema), controller.updateServiceStatus);
router.put("/:id/marketplaces", id, validate(serviceMarketplacesSchema), controller.setMarketplaces);
router.post("/:id/plans", id, validate(planSchema), createPlan);
router.post("/:id/price-preview", id, validate(pricePreviewSchema), controller.previewPrice);
router.delete("/:id", id, controller.deleteService);

export default router;