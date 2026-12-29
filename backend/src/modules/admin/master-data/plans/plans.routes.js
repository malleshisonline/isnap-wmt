import { Router } from "express";
import * as controller from "./plans.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import { planSchema } from "../services/services.validation.js";
import { idParamSchema, statusSchema } from "../catalogue.shared.js";

const router = Router();
const id = validate(idParamSchema, "params");

// Plans are read with their service and created at POST /services/:id/plans
router.patch("/:id", id, validate(planSchema), controller.update);
router.patch("/:id/status", id, validate(statusSchema), controller.updateStatus);

export default router;
