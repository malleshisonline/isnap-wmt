import { Router } from "express";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import servicesRoutes from "../../admin/master-data/services/services.routes.js"
import statesRoutes from "../../admin/master-data/states/states.routes.js"



const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.use("/services", servicesRoutes);
router.use("/states", statesRoutes);

export default router;