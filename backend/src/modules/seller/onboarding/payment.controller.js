import { verifyPaymentSchema } from "./onboarding.validation.js";
import * as service from "./payment.service.js";

// Express 5 sends rejected promises to the error handler, which uses AppError's status code
export const getPayment = async (req, res) => {
  res.json({ data: await service.getPayment(req.onboarding) });
};

export const createPayment = async (req, res) => {
  res.json({ data: await service.createPayment(req.onboarding) });
};

export const verifyPayment = async (req, res) => {
  const parsed = verifyPaymentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ message: "Validation failed", errors: parsed.error.issues });
  }
  const data = await service.verifyPayment(req.onboarding, parsed.data);
  // 202: Razorpay has not captured the money yet
  res.status(data.confirmed ? 200 : 202).json({ data });
};
