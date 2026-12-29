import { Router } from "express";
import * as controller from "./segments.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import {
  createSegmentSchema,
  updateSegmentSchema,
  listSegmentsQuerySchema,
} from "./segments.validation.js";
import { idParamSchema, statusSchema } from "../catalogue.shared.js";

const router = Router();
const id = validate(idParamSchema, "params");

// No delete: segments are linked to prices, so they are deactivated instead
router.post("/", validate(createSegmentSchema), controller.create);
router.get("/", validate(listSegmentsQuerySchema, "query"), controller.list);
router.get("/options", controller.options);
router.get("/:id", id, controller.get);
router.patch("/:id", id, validate(updateSegmentSchema), controller.update);
router.patch("/:id/status", id, validate(statusSchema), controller.updateStatus);

export default router;
