import { Router } from "express";
import { prisma } from "../config/db.js";
import adminRoutes from "../modules/shared/user-creation/admin.routes.js";
import authRoutes from "../modules/shared/auth/auth.routes.js";
import sellerRoutes from "./seller.routes.js"
import teamRoutes from "../modules/admin/teams/teams.routes.js";

const router = Router();



router.get("/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({
    success: true,
    message: "iSNAP API is running",
    db: "connected",
  });
});

router.use("/seller",sellerRoutes)

router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);
router.use("/api/teams",teamRoutes)

export default router;
