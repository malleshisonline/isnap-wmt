import { Router } from "express";
import { prisma } from "../config/db.js";
import adminRoutes from "../modules/shared/user-creation/admin.routes.js";
import authRoutes from "../modules/shared/auth/auth.routes.js";
import AdminsellerRoutes from "../modules/admin/sellers/seller.routes.js"
import leadRoutes from "../modules/admin/leads/lead.routes.js"
import masterDataRoutes from "../modules/admin/master-data/masterData.routes.js"
import teamsRoutes from "../modules/admin/teams/teams.routes.js";
import uploadsRouter from "../modules/admin/uploads/uploads.route.js";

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
router.use("/master-data",masterDataRoutes)
router.use('/uploads', uploadsRouter);

//seller Module Routes
router.use("/seller-portal",SellerPortalRouter)

export default router;
