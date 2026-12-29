// Finds payments that were made but never confirmed, for example when a webhook was missed.
import { env } from "../config/env.js";
import { recoverUnpaidPayments } from "../modules/seller/onboarding/payment.service.js";

const EVERY_MS = 15 * 60 * 1000;

let busy = false;
let timer;

async function run() {
  if (busy) return;
  busy = true;
  try {
    const recovered = await recoverUnpaidPayments();
    if (recovered) console.log(`Payment worker: recovered ${recovered} payment(s)`);
  } catch (err) {
    console.error("Payment worker:", err.message);
  } finally {
    busy = false;
  }
}

export function startPaymentWorker() {
  if (timer || !env.razorpayKeyId || !env.razorpayKeySecret) return;
  void run();
  timer = setInterval(() => void run(), EVERY_MS);
}
