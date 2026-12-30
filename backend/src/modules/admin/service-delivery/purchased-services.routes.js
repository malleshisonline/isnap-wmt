import { Router } from "express";
import { requirePermission } from "../../../core/permissions.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import * as controller from "./purchased-services.controller.js";
import { createTask } from "../tasks/tasks.controller.js";
import { manualTaskSchema } from "../tasks/tasks.validation.js";
import { listQuerySchema, regularEmployeeSchema, startDateSchema } from "./purchased-services.validation.js";

const router = Router();

// For the people who create tasks from what was bought: managers and Admin
router.use(requireAuth, requirePermission("tasks.create"));

router.get("/", validate(listQuerySchema, "query"), controller.list);
router.get("/:id", controller.get);
router.get("/:id/preview", validate(startDateSchema, "query"), controller.preview);
router.post("/:id/generate", validate(startDateSchema), controller.generate);
router.post("/:id/tasks", validate(manualTaskSchema), createTask);
router.patch("/:id/schedules/:scheduleId", requirePermission("tasks.assign"), validate(regularEmployeeSchema), controller.setEmployee);

export default router;
