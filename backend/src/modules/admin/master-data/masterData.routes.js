import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import { requirePermission } from "../../../core/permissions.js";
import servicesRoutes from "../../admin/master-data/services/services.routes.js"
import statesRoutes from "../../admin/master-data/states/states.routes.js"
import categoriesRoutes from "../../admin/master-data/categories/categories.routes.js"

const router = Router();

// Master data is global reference data (no row scope), so every sub-router uses the same
// rule: reading needs master-data.view, writing needs create / edit / delete.
// Activating or deactivating (PATCH /:id/status) counts as an edit.
const PERMISSION_BY_METHOD = {
  GET: "master-data.view",
  POST: "master-data.create",
  PATCH: "master-data.edit",
  PUT: "master-data.edit",
  DELETE: "master-data.delete",
};

const requireMasterDataPermission = (req, res, next) => {
  const key = PERMISSION_BY_METHOD[req.method];
  if (!key) return res.status(405).json({ message: "Method not allowed." });
  return requirePermission(key)(req, res, next);
};

router.use(requireAuth, requireMasterDataPermission);

router.use("/services", servicesRoutes);
router.use("/states", statesRoutes);
router.use("/categories", categoriesRoutes);

export default router;
