// The only file that talks to Razorpay. Amounts are in paise, as Razorpay expects.
import crypto from "node:crypto";
import { env } from "../../../config/env.js";
import AppError from "../../../utils/ApiError.js";

const API = "https://api.razorpay.com/v1";
const TIMEOUT_MS = 15_000;

function getKeys() {
  const { razorpayKeyId: keyId, razorpayKeySecret: keySecret } = env;
  if (!keyId || !keySecret) throw new AppError(503, "Online payment is not set up yet");
  return { keyId, keySecret };
}

async function call(path, body) {
  const { keyId, keySecret } = getKeys();
  let res;
  let data;
  try {
    res = await fetch(`${API}${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    data = await res.json();
  } catch (err) {
    console.error(`Razorpay ${path} failed:`, err.message);
    throw new AppError(502, "Could not reach the payment service. Try again");
  }
  if (!res.ok) {
    console.error(`Razorpay ${path} returned ${res.status}:`, data?.error?.description);
    throw new AppError(502, "The payment service returned an error. Try again");
  }
  return data;
}

// Safe to send to the browser. The key secret never is.
export const getPublicKey = () => getKeys().keyId;

export const createOrder = ({ amount, currency, receipt }) =>
  call("/orders", { amount, currency, receipt });

export const fetchPayment = (paymentId) => call(`/payments/${encodeURIComponent(paymentId)}`);

export const fetchOrderPayments = async (orderId) =>
  (await call(`/orders/${encodeURIComponent(orderId)}/payments`)).items;

function matchesHmac(content, signature, secret) {
  const expected = crypto.createHmac("sha256", secret).update(content).digest();
  const received = Buffer.from(String(signature ?? ""), "hex");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

// Razorpay signs "orderId|paymentId" with our secret, so the browser cannot invent a payment
export const isValidSignature = ({ orderId, paymentId, signature }) =>
  matchesHmac(`${orderId}|${paymentId}`, signature, getKeys().keySecret);

// Webhooks are signed with their own secret, over the exact bytes received
export function isValidWebhook(rawBody, signature) {
  if (!env.razorpayWebhookSecret) throw new AppError(503, "Razorpay webhook is not set up yet");
  return matchesHmac(rawBody, signature, env.razorpayWebhookSecret);
}
