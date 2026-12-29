import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { requirePermission } from "../../../core/permissions.js";
import requireAuth from "../../../middlewares/requireAuth.js";
import requireRole from "../../../middlewares/requireRole.js";
import { verifyPaymentSchema } from "../onboarding/onboarding.validation.js";
import * as service from "./bills.service.js";

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
const router = Router();

router.use(requireAuth, requireRole("SELLER"), requirePermission("billing.view"));

router.get("/", async (req, res) => {
  res.json({ data: { bills: await service.listBills(req.user.id) } });
});

// Safe to repeat: returns the same Razorpay order
router.post("/:id/pay", limiter, async (req, res) => {
  res.json({ data: await service.payBill(req.user.id, req.params.id) });
});

router.post("/:id/verify", limiter, async (req, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
  }
  const data = await service.verifyBill(req.user.id, req.params.id, parsed.data);
  res.status(data.confirmed ? 200 : 202).json({ data });
});

export default router;
