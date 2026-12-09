import express from 'express'
import { login,logout,me,forgotPassword,resetPassword} from "../controllers/auth.controller.js";
import requireAuth from '../middlewares/requireAuth.js'
import { verifyInvitation,acceptInvitation } from '../controllers/invitation.controller.js';
import { resendInvitation } from '../controllers/admin-user.controller.js';

const router = express.Router();

router.post("/login", login);
router.post("/logout", requireAuth, logout);
router.get("/me", requireAuth, me);
router.post("/forgot-password",forgotPassword)
router.post("/reset-password",resetPassword)

router.get("/verify-invitation", verifyInvitation);
router.post("/accept-invitation", acceptInvitation);
router.post("/users/:id/resend-invitation", resendInvitation);

export default router;