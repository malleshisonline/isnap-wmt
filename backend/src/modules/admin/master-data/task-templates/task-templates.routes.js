import { Router } from "express";
import { requirePermission } from "../../../../core/permissions.js";
import requireAuth from "../../../../middlewares/requireAuth.js";
import { validate } from "../../../../middlewares/validate.middleware.js";
import { statusSchema } from "../catalogue.shared.js";
import * as controller from "./task-templates.controller.js";
import { taskSchema } from "./task-templates.validation.js";

const router = Router();
const canView = requirePermission("task-templates.view");
const canEdit = requirePermission("task-templates.edit");
// Managers can edit templates, but deleting is for Admin like the rest of master data
const canDelete = requirePermission("master-data.delete");

router.use(requireAuth);

router.get("/", canView, controller.list);
router.get("/services/:id", canView, controller.get);
router.post("/services/:id/tasks", canEdit, validate(taskSchema), controller.createTask);
router.patch("/tasks/:id", canEdit, validate(taskSchema), controller.updateTask);
router.patch("/tasks/:id/status", canEdit, validate(statusSchema), controller.updateTaskStatus);
router.delete("/services/:id", canDelete, controller.removeTemplate);
router.delete("/tasks/:id", canDelete, controller.removeTask);

export default router;
