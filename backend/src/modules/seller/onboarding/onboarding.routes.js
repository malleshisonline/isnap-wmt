import { Router } from "express";
import {rateLimit} from "express-rate-limit";
import * as c from "./onboarding.controller.js";
import { requireOnboarding } from "./onboarding.service.js";
import * as a from "./agreement.controller.js";
import * as p from "./payment.controller.js";
import { setPassword } from "./password.controller.js";
import { uploadSingleFile, uploadSingleFileOf } from "../../admin/uploads/uploads.middleware.js";

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const uploadLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const paymentLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
const passwordLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const router = Router();

// Access (task 3) - public
router.post("/session", limiter, c.startSession);
router.post("/request-link", limiter, c.requestLink);

router.post(
  "/uploads/:type",
  uploadLimiter,
  requireOnboarding,
  (req, res, next) => {
    if (req.params.type !== "business-logo") {
      return res.status(404).json({ message: "Unknown upload type" });
    }
    if (!["BUSINESS_INFO", "SERVICE_SELECTION"].includes(req.onboarding.status)) {
      return res.status(409).json({ message: "Business logo cannot be changed at this step" });
    }
    return next();
  },
  uploadSingleFile,
  c.uploadBusinessLogo,
);

router.use(requireOnboarding);
router.get("/me", c.getMe);

// Business info (task 4)
router.get("/states", c.listStates);            // active states from master data
router.put("/business", c.saveBusiness);        // draft or submit

// Service selection (task 5)
router.get("/services", c.listServices);        // groups, marketplaces and pricing plans
router.put("/services", c.saveServices);

// Agreement (task 6)
router.get("/agreement", a.getAgreement);
router.get("/agreement/download", a.downloadAgreement);
router.post("/agreement/otp", limiter, a.sendOtp);
router.post("/agreement/sign", limiter, a.signAgreement);   // sign online with the code
router.post("/agreement/upload", uploadLimiter, uploadSingleFileOf("signed-agreement"), a.uploadSignedAgreement); // signed on paper

// Payment (task 7)
router.get("/payment", p.getPayment);
router.post("/payment", paymentLimiter, p.createPayment);          // safe to repeat: returns the same order
router.post("/payment/verify", paymentLimiter, p.verifyPayment);

// Password (task 9)
router.post("/password", passwordLimiter, setPassword);   // activates the account and ends onboarding

export default router;