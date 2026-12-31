import { Router } from "express";
import { prisma } from "../config/db.js";
import adminRoutes from "../modules/shared/user-creation/admin.routes.js";
import authRoutes from "../modules/shared/auth/auth.routes.js";
import AdminsellerRoutes from "../modules/admin/sellers/seller.routes.js"
import sellerRoutes from "../modules/admin/sellers/seller.routes.js"
import sellerPortalRoutes from "./seller.routes.js";
import leadRoutes from "../modules/admin/leads/lead.routes.js"
import masterDataRoutes from "../modules/admin/master-data/masterData.routes.js"
import taskTemplateRoutes from "../modules/admin/master-data/task-templates/task-templates.routes.js"
import purchasedServiceRoutes from "../modules/admin/service-delivery/purchased-services.routes.js"
import taskRoutes from "../modules/admin/tasks/tasks.routes.js"
import teamsRoutes from "../modules/admin/teams/teams.routes.js";
import uploadsRouter from "../modules/admin/uploads/uploads.route.js";
import {
  accessRouter,
  permissionsRouter,
  rolesRouter,
} from "../modules/admin/access-control/access.routes.js";

import accountRoutes from "../modules/shared/account/account.routes.js";
import notificationRoutes from "../modules/shared/notifications/notifications.routes.js";
import SellerPortalRouter from "../modules/seller/seller.routes.js";

const router = Router();



router.get("/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({
    success: true,
    message: "iSNAP API is running",
    db: "connected",
  });
});

router.use("/auth", authRoutes);
//admin module routes
router.use("/admin", adminRoutes);
router.use("/teams", teamsRoutes);
router.use("/leads",leadRoutes)
router.use("/sellers",AdminsellerRoutes)
router.use("/sellers",sellerRoutes)
router.use("/seller", sellerPortalRoutes);
// Before /master-data: templates have their own permissions, limited to the user's department
router.use("/master-data/task-templates", taskTemplateRoutes);
router.use("/master-data",masterDataRoutes)
router.use("/purchased-services", purchasedServiceRoutes);
router.use("/tasks", taskRoutes);
router.use('/uploads', uploadsRouter);
router.use("/roles", rolesRouter);
router.use("/permissions", permissionsRouter);
router.use("/access", accessRouter);
router.use("/notifications", notificationRoutes);
router.use("/account", accountRoutes);

//seller Module Routes
router.use("/seller-portal",SellerPortalRouter)

export default router;
