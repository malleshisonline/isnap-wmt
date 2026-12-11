import express from "express";
import { resendInvitation } from "../user-creation/admin-user.controller.js";
import {
  acceptInvitation,
  verifyInvitation,
} from "../user-creation/invitation.controller.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import {
  forgotPassword,
  login,
  logout,
  me,
  resetPassword,
} from "./auth.controller.js";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  validate,
} from "./auth.validation.js";

const router = express.Router();

router.post("/login", validate(loginSchema), login);
router.post("/logout", requireAuth, logout);
router.get("/me", requireAuth, me);
router.post("/forgot-password", validate(forgotPasswordSchema), forgotPassword);
router.post("/reset-password", validate(resetPasswordSchema), resetPassword);

router.get("/verify-invitation", verifyInvitation);
router.post("/accept-invitation", acceptInvitation);
router.post(
  "/users/:id/resend-invitation",
  requireAuth,
  requireRole("ADMIN"),
  resendInvitation
);

export default router;