import { checkoutResultSchema } from "../schemas/paymentSchema";

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";
const storageKey = (id) => `payment-result:${id}`;

// Errors with a message that is safe to show to the seller
export class CheckoutError extends Error {}

let script;

export function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  script ??= new Promise((resolve, reject) => {
    const element = document.createElement("script");
    element.src = SCRIPT_URL;
    element.onload = resolve;
    element.onerror = () => {
      element.remove();
      script = undefined; // so the next click tries again
      reject(new CheckoutError("Couldn't open the payment window. Check your connection or ad blocker and try again."));
    };
    document.head.append(element);
  });
  return script;
}

// Opens the popup. Resolves with the signed result, or rejects when the seller closes it.
export function openCheckout({ keyId, orderId, amount, currency, prefill }, description) {
  return new Promise((resolve, reject) => {
    let failure;
    const popup = new window.Razorpay({
      key: keyId,
      order_id: orderId,
      amount,
      currency,
      prefill,
      name: "iSnap WMT",
      description,
      remember_customer: false, // no "save your card" step, which asks for an SMS code before paying
      theme: { color: "#14461a" },
      handler: resolve,
      modal: {
        confirm_close: true,
        ondismiss: () => reject(new CheckoutError(
          `${failure ?? "The payment window was closed."} If money left your account, don't pay again. Contact support.`,
        )),
      },
    });
    // The seller can retry inside the popup, so only remember the reason
    popup.on("payment.failed", ({ error }) => {
      failure = error?.description || "The payment failed.";
    });
    popup.open();
  });
}

// The result is kept until it is confirmed, so a page refresh cannot lose a payment.
// id: what is being paid, "onboarding" or a bill id
export const saveResult = (id, result) => sessionStorage.setItem(storageKey(id), JSON.stringify(result));
export const clearResult = (id) => sessionStorage.removeItem(storageKey(id));
export const loadResult = (id) => {
  try {
    return checkoutResultSchema.parse(JSON.parse(sessionStorage.getItem(storageKey(id))));
  } catch {
    return null;
  }
};
