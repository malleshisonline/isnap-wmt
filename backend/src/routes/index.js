import { Router } from "express";
import { prisma } from "../config/db.js";
import adminRoutes from './admin.routes.js';
import sellerRoutes from './seller.routes.js';

const router = Router();

console.log("inside index route file")

router.get("/health", async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({
    success: true,
    message: "iSNAP API is running",
    db: "connected",
  });
});

router.use("/admin", adminRoutes);
router.use("/seller", sellerRoutes);

export default router;
