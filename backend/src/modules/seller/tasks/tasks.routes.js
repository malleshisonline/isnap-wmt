import { Router } from "express";
import { requirePermission } from "../../../core/permissions.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { validate } from "../../../middlewares/validate.middleware.js";
import * as service from "./tasks.service.js";
import { listServiceTasksSchema } from "./tasks.validation.js";

const router = Router();

// Read-only: sellers follow the work, only staff change it
router.use(requireAuth, requireRole("SELLER"), requirePermission("tasks.view"));

router.get("/", async (req, res) => {
  res.json({ data: await service.listServices(req.user.id) });
});

router.get("/:serviceId", validate(listServiceTasksSchema, "query"), async (req, res) => {
  res.json({ data: await service.listServiceTasks(req.user.id, req.params.serviceId, req.validated.query) });
});

export default router;
