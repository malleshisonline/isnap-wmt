import { Router } from "express";
import { requirePermission } from "../../../core/permissions.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import { documentTypeSchema } from "../../seller/documents/documents.validation.js";
import * as controller from "./tasks.controller.js";
import {
  assigneesSchema, assignSchema, commentSchema, documentLinkSchema, listTasksSchema, noteSchema, progressSchema, reasonSchema,
} from "./tasks.validation.js";

const router = Router();
const canView = requirePermission("tasks.view");
const canWork = requirePermission("tasks.edit");
const canAssign = requirePermission("tasks.assign");

// Sellers also have tasks.view, for their own portal
router.use(requireAuth, requireRole("ADMIN", "MANAGER", "EMPLOYEE"));

router.get("/", canView, validate(listTasksSchema, "query"), controller.list);
router.get("/assignees", canAssign, validate(assigneesSchema, "query"), controller.assignees);
router.post("/assign", canAssign, validate(assignSchema), controller.assign);
router.get("/:id", canView, controller.get);
router.post("/:id/comments", canView, validate(commentSchema), controller.comment);
router.post("/:id/cancel", canAssign, validate(reasonSchema), controller.cancel);

// The seller's private documents, only for the employee working on the task
router.get(
  "/:id/documents/:type/link",
  canWork, validate(documentTypeSchema, "params"), validate(documentLinkSchema, "query"), controller.documentLink,
);
router.get("/:id/products/:submissionId/link", canWork, controller.productLink);
router.get("/:id/bank-account", canWork, controller.bankAccount);

router.post("/:id/accept", canWork, controller.accept);
router.post("/:id/reject", canWork, validate(reasonSchema), controller.reject);
router.post("/:id/start", canWork, controller.start);
router.post("/:id/progress", canWork, validate(progressSchema), controller.progress);
router.post("/:id/complete", canWork, validate(noteSchema), controller.complete);

export default router;
