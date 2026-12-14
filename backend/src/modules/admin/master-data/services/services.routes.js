import { Router } from "express";
import * as controller from "./services.controller.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import {
  createServiceSchema,
  updateServiceSchema,
  updateServiceStatusSchema,
  listServicesQuerySchema,
  serviceIdParamSchema,
} from "./services.validation.js";
// import your auth / RBAC middleware here

const router = Router();

// router.use(authenticate, authorize("ADMIN"));

router.post("/", validate(createServiceSchema), controller.createService);

router.get("/", validate(listServicesQuerySchema, "query"), controller.listServices);

// Must be declared before "/:id", otherwise "options" is read as an id
router.get("/options", controller.listServiceOptions);

router.get("/:id", validate(serviceIdParamSchema, "params"), controller.getService);

router.patch(
  "/:id",
  validate(serviceIdParamSchema, "params"),
  validate(updateServiceSchema),
  controller.updateService,
);

router.patch(
  "/:id/status",
  validate(serviceIdParamSchema, "params"),
  validate(updateServiceStatusSchema),
  controller.updateServiceStatus,
);

router.delete("/:id", validate(serviceIdParamSchema, "params"), controller.deleteService);

export default router;