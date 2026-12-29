import { z } from "zod";
import { agreementResponseSchema } from "./agreementSchema";

// GET /payment. Money is in paise.
export const paymentResponseSchema = z.object({
  amount: z.number(),
  summary: agreementResponseSchema.shape.summary,
  paymentStatus: z.string().nullable(), // null until the seller starts paying
  paymentId: z.string().nullable(),
});

// POST /payment: what the Razorpay popup needs
export const checkoutSchema = z.object({
  keyId: z.string(),
  orderId: z.string(),
  amount: z.number(),
  currency: z.string(),
  prefill: z.object({ name: z.string(), email: z.string(), contact: z.string() }).partial(),
});

// What the popup returns after a payment
export const checkoutResultSchema = z.object({
  razorpay_order_id: z.string(),
  razorpay_payment_id: z.string(),
  razorpay_signature: z.string(),
});
