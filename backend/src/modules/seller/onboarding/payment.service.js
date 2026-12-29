// Razorpay payments: the onboarding amount of a signed agreement, and monthly bills. Money is in paise.
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import AppError from "../../../utils/ApiError.js";
import * as razorpay from "./razorpay.client.js";
import { ORDER_DETAILS } from "./service-order.details.js";
import { summarise } from "./service-order.pricing.js";

const CURRENCY = "INR";
const UNPAID = ["CREATED", "FAILED"]; // a failed attempt can be retried on the same Razorpay order

const findLivePayment = (key) => prisma.payment.findUnique({ where: { activeKey: key } });

async function getSignedAgreement(onboarding) {
  const agreement = await prisma.agreement.findUnique({
    where: { activeKey: onboarding.id },
    include: { order: { include: ORDER_DETAILS } },
  });
  if (agreement?.status !== "SIGNED") throw new AppError(409, "Sign the agreement first");
  return agreement;
}

export async function getPayment(onboarding) {
  const agreement = await getSignedAgreement(onboarding);
  const payment = await findLivePayment(agreement.id);
  return {
    onboardingStatus: onboarding.status,
    amount: agreement.totalAmount,
    currency: CURRENCY,
    summary: agreement.order ? summarise(agreement.order.items) : null,
    paymentStatus: payment?.status ?? null, // null = the seller has not started paying
    paymentId: payment?.gatewayPaymentId ?? null,
    capturedAt: payment?.capturedAt ?? null,
  };
}

// Onboarding: pay the "payable now" amount of the signed agreement
export async function createPayment(onboarding) {
  if (onboarding.status !== "PAYMENT_PENDING") {
    throw new AppError(409, "There is no payment due at this step");
  }
  const agreement = await getSignedAgreement(onboarding);
  return startCheckout({
    key: agreement.id,
    amount: agreement.totalAmount,
    target: { agreementId: agreement.id },
    profile: onboarding.sellerProfile,
  });
}

export async function verifyPayment(onboarding, input) {
  const agreement = await getSignedAgreement(onboarding);
  return { status: onboarding.status, ...(await confirmCheckout(agreement.id, input)) };
}

// ---- Shared by onboarding payments and monthly bills. key is the payment's activeKey. ----

// Returns what Razorpay Checkout needs. Repeated calls return the same order.
// amount must come from our own records, never from the request.
export async function startCheckout({ key, amount, target, profile }) {
  if (amount <= 0) throw new AppError(409, "There is nothing to pay");

  let payment = await findLivePayment(key);
  if (!payment) {
    const order = await razorpay.createOrder({ amount, currency: CURRENCY, receipt: key });
    try {
      payment = await prisma.payment.create({
        data: { ...target, activeKey: key, amount, currency: CURRENCY, gatewayOrderId: order.id },
      });
    } catch (err) {
      // P2002: another click saved its order first. Use that one; ours is never shown or paid.
      if (err.code !== "P2002") throw err;
      payment = await findLivePayment(key);
      if (!payment) throw err;
    }
  } else if (UNPAID.includes(payment.status)) {
    // The seller may have paid earlier and closed the page. Never ask for the money twice.
    if (await recoverPayment(payment)) throw new AppError(409, "This is already paid");
    // Keeps the order inside the recovery job's window
    await prisma.payment.update({ where: { id: payment.id }, data: { updatedAt: new Date() } });
  }
  if (!UNPAID.includes(payment.status)) throw new AppError(409, "This is already paid");

  const { businessName, sellerName, contactEmail, mobileNumber } = profile;
  return {
    keyId: razorpay.getPublicKey(),
    orderId: payment.gatewayOrderId,
    amount: payment.amount,
    currency: payment.currency,
    prefill: { name: businessName || sellerName, email: contactEmail, contact: mobileNumber },
  };
}

// Called when Checkout reports success. The browser is not trusted: Razorpay confirms everything.
export async function confirmCheckout(key, input) {
  const orderId = input.razorpay_order_id;
  const paymentId = input.razorpay_payment_id;

  const payment = await findLivePayment(key);
  // Also stops a seller from using another seller's payment
  if (!payment || payment.gatewayOrderId !== orderId) throw new AppError(404, "Payment not found");
  if (!razorpay.isValidSignature({ orderId, paymentId, signature: input.razorpay_signature })) {
    throw new AppError(400, "Payment could not be verified");
  }

  const remote = await razorpay.fetchPayment(paymentId);
  assertMatches(payment, remote);
  if (remote.status === "failed") throw new AppError(402, "The payment failed. Try again");
  if (remote.status !== "captured") return { paymentStatus: payment.status, confirmed: false };
  return markCaptured(payment.id, remote);
}

const RECOVERY_DAYS = 3;

// Asks Razorpay whether an unpaid order was paid without us hearing about it
async function recoverPayment(payment) {
  const captured = (await razorpay.fetchOrderPayments(payment.gatewayOrderId))
    .filter((remote) => remote.status === "captured");
  for (const remote of captured) {
    assertMatches(payment, remote);
    await markCaptured(payment.id, remote);
  }
  return captured.length > 0;
}

// Run on a timer. One failing payment never stops the others.
export async function recoverUnpaidPayments() {
  const payments = await prisma.payment.findMany({
    where: {
      activeKey: { not: null },
      status: { in: UNPAID },
      updatedAt: { gt: new Date(Date.now() - RECOVERY_DAYS * 24 * 60 * 60 * 1000) },
    },
    orderBy: { updatedAt: "desc" },
  });
  let recovered = 0;
  for (const payment of payments) {
    try {
      if (await recoverPayment(payment)) recovered += 1;
    } catch (err) {
      console.error(`Payment ${payment.id} could not be checked:`, err.message);
    }
  }
  return recovered;
}

// ---- Webhook events. remote and refund come from a body whose signature was checked. ----

const findByOrder = (remote) =>
  remote?.order_id
    ? prisma.payment.findUnique({ where: { gatewayOrderId: remote.order_id } })
    : null;

export async function handleCaptured(remote) {
  const payment = await findByOrder(remote);
  if (!payment) return; // not one of our payments
  assertMatches(payment, remote);
  await markCaptured(payment.id, remote);
}

// Only a note: the seller can still pay the same order
export async function handleFailed(remote) {
  if (!remote?.order_id) return;
  await prisma.payment.updateMany({
    where: { gatewayOrderId: remote.order_id, status: "CREATED" },
    data: { status: "FAILED" },
  });
}

// Refunds are made in the Razorpay dashboard. This only records them; the onboarding step does not change.
// A fully refunded monthly bill is cancelled, so the seller is not reminded to pay it again.
export async function handleRefunded(remote, refund) {
  const payment = await findByOrder(remote);
  if (!payment) return;
  // Events can arrive out of order. An error makes Razorpay send this one again later.
  if (UNPAID.includes(payment.status)) throw new Error(`Refund ${refund.id} arrived before its payment`);
  if (payment.gatewayPaymentId !== remote.id) return; // refund of a duplicate payment

  const full = remote.amount_refunded >= payment.amount;
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: "CAPTURED" },
      data: { refundReference: refund.id, ...(full && { status: "REFUNDED", activeKey: null }) },
    });
    if (count !== 1) return;
    if (full && payment.billId) {
      await tx.monthlyBill.update({ where: { id: payment.billId }, data: { status: "CANCELLED" } });
    }
    await writeAudit(tx, {
      actorId: null,
      action: full ? "payment.refunded" : "payment.partially_refunded",
      entity: "Payment",
      entityId: payment.id,
      after: { refundId: refund.id, amount: refund.amount, totalRefunded: remote.amount_refunded },
    });
  });
}

function assertMatches(payment, remote) {
  if (
    remote.order_id !== payment.gatewayOrderId ||
    remote.amount !== payment.amount ||
    remote.currency !== payment.currency
  ) {
    console.error(`Payment ${payment.id} does not match Razorpay payment ${remote.id}`);
    throw new AppError(409, "The payment does not match the amount due. Contact support");
  }
}

// The seller paid twice. Kept in the audit log so an Admin can refund the second payment.
async function flagDuplicate(tx, id, remote) {
  console.error(`Second Razorpay payment ${remote.id} for payment ${id}: refund needed`);
  const duplicate = { action: "payment.duplicate", entity: "Payment", entityId: id };
  const known = await tx.auditLog.findFirst({
    where: { ...duplicate, after: { path: ["gatewayPaymentId"], equals: remote.id } },
  });
  if (known) return;
  await writeAudit(tx, {
    ...duplicate,
    actorId: null,
    after: { gatewayPaymentId: remote.id, amount: remote.amount },
  });
}

async function markBillPaid(tx, { id, billId }) {
  const { count } = await tx.monthlyBill.updateMany({
    where: { id: billId, status: "DUE" },
    data: { status: "PAID", paidAt: new Date() },
  });
  // The money is real, so the payment record stays either way
  if (count !== 1) console.error(`Payment ${id} captured, but monthly bill ${billId} was not due`);
}

// Records confirmed money and moves the seller on (or pays the bill), all or nothing. Safe to run twice.
// remote: the payment as returned by the Razorpay API, never data from the browser.
export function markCaptured(id, remote) {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { id, status: { in: UNPAID } },
      data: { status: "CAPTURED", gatewayPaymentId: remote.id, capturedAt: new Date() },
    });
    const payment = await tx.payment.findUnique({
      where: { id },
      include: { agreement: { select: { onboardingId: true } } },
    });
    if (count === 0 && payment.gatewayPaymentId !== remote.id) await flagDuplicate(tx, id, remote);

    if (payment.billId) {
      if (count === 1) await markBillPaid(tx, payment);
      return { paymentStatus: payment.status, confirmed: true };
    }

    const { onboardingId } = payment.agreement;
    if (count === 1) {
      const moved = await tx.sellerOnboarding.updateMany({
        where: { id: onboardingId, status: "PAYMENT_PENDING" },
        data: { status: "PASSWORD_PENDING", lastActivityAt: new Date() },
      });
      if (moved.count === 1) {
        await tx.onboardingEvent.create({
          data: {
            onboardingId,
            fromStatus: "PAYMENT_PENDING",
            toStatus: "PASSWORD_PENDING",
            note: `Razorpay payment ${remote.id}`,
          },
        });
      } else {
        // The money is real, so keep the record even if the onboarding was cancelled meanwhile
        console.error(`Payment ${id} captured, but onboarding ${onboardingId} was not waiting for it`);
      }
    }

    const { status } = await tx.sellerOnboarding.findUnique({ where: { id: onboardingId } });
    return { status, paymentStatus: payment.status, confirmed: true };
  });
}
