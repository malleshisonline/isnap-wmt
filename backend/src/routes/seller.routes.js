import express from "express";
import requireAuth from "../middlewares/requireAuth.js";
import requireRole from '../middlewares/requireRole.js'
import catalogRoutes from "../modules/seller/onboarding/catalog.routes.js"


const router = express.Router();

router.use(requireAuth, requireRole("SELLER"));

router.get("/dashboard", (req, res) => {
  res.json({ message: "Welcome to the seller dashboard." });
});
router.use("/services", catalogRoutes);


export default router;
