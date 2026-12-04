import { Router } from "express";
import adminCategoryRoutes from "./category/adminCategory.routes.js";
import adminStateRoutes from "./state/adminState.routes.js";
import adminServiceRoutes from "./services/adminService.routes.js";

const router = Router();

router.use("/states", adminStateRoutes);
router.use("/categories", adminCategoryRoutes);
router.use("/services", adminServiceRoutes);

export default router;
