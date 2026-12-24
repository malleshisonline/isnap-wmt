import { Router } from "express";
import * as controller from "./marketplaces.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import {
  createMarketplaceSchema,
  updateMarketplaceSchema,
  listMarketplacesQuerySchema,
} from "./marketplaces.validation.js";
import { idParamSchema, statusSchema } from "../catalogue.shared.js";

const router = Router();
const id = validate(idParamSchema, "params");

router.post("/", validate(createMarketplaceSchema), controller.create);
router.get("/", validate(listMarketplacesQuerySchema, "query"), controller.list);
router.get("/options", controller.options);
router.get("/types", controller.types);
router.get("/:id", id, controller.get);
router.patch("/:id", id, validate(updateMarketplaceSchema), controller.update);
router.patch("/:id/status", id, validate(statusSchema), controller.updateStatus);
router.delete("/:id", id, controller.remove);

export default router;
