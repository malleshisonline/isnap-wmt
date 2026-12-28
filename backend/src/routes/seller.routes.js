import express from "express";
import requireAuth from "../middlewares/requireAuth.js";
import requireRole from '../middlewares/requireRole.js'



const router = express.Router();

router.use(requireAuth, requireRole("SELLER"));

router.get("/dashboard", (req, res) => {
  res.json({ message: "Welcome to the seller dashboard." });
});



export default router;
