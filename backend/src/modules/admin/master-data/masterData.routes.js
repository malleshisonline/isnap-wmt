import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import servicesRoutes from "../../admin/master-data/services/services.routes.js"
import statesRoutes from "../../admin/master-data/states/states.routes.js"
import categoriesRoutes from "../../admin/master-data/categories/categories.routes.js"



const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.use("/services", servicesRoutes);
router.use("/states", statesRoutes);
router.use("/categories", categoriesRoutes);

export default router;