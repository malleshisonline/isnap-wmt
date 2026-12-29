import { env } from "../../../config/env.js";
import { runBilling } from "../bills/billing.service.js";
import { passwordSchema } from "./onboarding.validation.js";
import * as service from "./password.service.js";

export const setPassword = async (req, res) => {
  const parsed = passwordSchema.safeParse(req.body);
  if (!parsed.success) {
    // The issues are not returned, so nothing about the password is echoed back
    return res.status(400).json({ message: "Password must be between 12 and 128 characters." });
  }
  await service.setPassword(req.onboarding, parsed.data.password);

  // The first monthly bill is ready when the seller logs in. If this fails, the hourly job creates it.
  await runBilling(new Date(), req.onboarding.sellerProfileId).catch((err) =>
    console.error("First monthly bill not created:", err.message));

  // The account is active even if this fails: a completed onboarding session is refused anyway
  req.session.destroy((err) => {
    if (err) console.error("Onboarding session not removed:", err.message);
    res.clearCookie("isnap.sid", {
      httpOnly: true,
      secure: env.nodeEnv === "production",
      sameSite: "lax",
      path: "/",
    });
    res.json({ message: "Your account is ready. Log in with your new password." });
  });
};
