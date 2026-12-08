import express from "express";
import requireAuth from "../middlewares/requireAuth.js";
import requireRole from '../middlewares/requireRole.js'
import { createUser,listUsers } from "../controllers/admin-user.controller.js";

const router = express.Router();

router.use(requireAuth, requireRole("ADMIN"));

router.get("/dashboard", (req, res) => {
  res.json({ message: "Welcome to the admin dashboard." });
});

router.get("/users", listUsers);
router.post("/users", createUser);

export default router;
