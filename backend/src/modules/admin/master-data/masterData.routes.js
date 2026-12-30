import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import { requireAnyPermission, requirePermission } from "../../../core/permissions.js";
import statesRoutes from "../../admin/master-data/states/states.routes.js"
import categoriesRoutes from "../../admin/master-data/categories/categories.routes.js"
import marketplaceRoutes from "../master-data/marketplaces/marketplaces.routes.js"
import serviceRoutes from "../master-data/services/services.routes.js"
import serviceGroupRoutes from "../master-data/service-groups/service-groups.routes.js"
import segmentRoutes from "../master-data/segments/segments.routes.js"
import planRoutes from "../master-data/plans/plans.routes.js"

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
  // The seller form lists the states, also for people without access to master data
  if (req.method === "GET" && req.path === "/states") return requireAnyPermission(key, "sellers.view")(req, res, next);
  return requirePermission(key)(req, res, next);
};

router.use(requireAuth, requireMasterDataPermission);

// router.use("/services", servicesRoutes);
router.use("/states", statesRoutes);
router.use("/categories", categoriesRoutes);
router.use("/marketplaces", marketplaceRoutes);
router.use("/service-groups", serviceGroupRoutes);
router.use("/segments", segmentRoutes);
router.use("/services", serviceRoutes);
router.use("/plans", planRoutes);

export default router;
