import { Router } from "express";
import * as controller from "./states.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import {
  createStateSchema,
  updateStateSchema,
  updateStateStatusSchema,
  listStatesQuerySchema,
  stateIdParamSchema,
} from "./states.validation.js";
// import your auth / RBAC middleware here

const router = Router();

// router.use(authenticate, authorize("ADMIN"));

router.post("/", validate(createStateSchema), controller.createState);

router.get("/", validate(listStatesQuerySchema, "query"), controller.listStates);

// Must be declared before "/:id", otherwise "options" is read as an id
router.get("/options", controller.listStateOptions);

router.get("/:id", validate(stateIdParamSchema, "params"), controller.getState);

router.patch(
  "/:id",
  validate(stateIdParamSchema, "params"),
  validate(updateStateSchema),
  controller.updateState,
);

router.patch(
  "/:id/status",
  validate(stateIdParamSchema, "params"),
  validate(updateStateStatusSchema),
  controller.updateStateStatus,
);

router.delete("/:id", validate(stateIdParamSchema, "params"), controller.deleteState);

export default router;