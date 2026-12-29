import { checkoutSchema, paymentResponseSchema } from "../schemas/paymentSchema";
import { onboardingClient } from "./onboardingClient";

const URL = "/seller-portal/onboarding/payment";

export const getPayment = async () =>
  paymentResponseSchema.parse((await onboardingClient.get(URL)).data.data);

export const startPayment = async () =>
  checkoutSchema.parse((await onboardingClient.post(URL)).data.data);

// { status, paymentStatus, confirmed }. confirmed is false while Razorpay is still processing.
export const verifyPayment = async (result) =>
  (await onboardingClient.post(`${URL}/verify`, result)).data.data;
