import { Router } from "express";
import {rateLimit} from "express-rate-limit";
import * as c from "./onboarding.controller.js";
import { requireOnboarding } from "./onboarding.service.js";
import * as a from "./agreement.controller.js";

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const router = Router();

// Access (task 3) - public
router.post("/session", limiter, c.startSession);
router.post("/request-link", limiter, c.requestLink);

router.use(requireOnboarding);
router.get("/me", c.getMe);

// Business info (task 4)
router.put("/business", c.saveBusiness);        // draft or submit

// Service selection (task 5)
router.get("/services", c.listServices);        // price and timeline
router.put("/services", c.saveServices);

// Agreement (task 6)
router.get("/agreement", a.getAgreement);
router.get("/agreement/download", a.downloadAgreement);
router.post("/agreement/otp", limiter, a.sendOtp);
router.post("/agreement/sign", limiter, a.signAgreement);

// Payment (task 7)
// router.post("/payment", c.createPayment);
// router.post("/payment/verify", c.verifyPayment);

// Password (task 9)
// router.post("/password", c.setPassword);

export default router;