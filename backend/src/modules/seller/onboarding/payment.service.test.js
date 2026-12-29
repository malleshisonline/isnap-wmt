import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import { api } from "../../../test/helpers.js";
import { recoverUnpaidPayments } from "./payment.service.js";

// This file makes more requests than the limiter allows one address in 15 minutes
vi.mock("express-rate-limit", () => ({ default: () => (req, res, next) => next(), rateLimit: () => (req, res, next) => next() }));

// No Cloudinary and no browser
vi.mock("../../admin/uploads/uploads.service.js", async (original) => ({
  ...(await original()),
  uploadFileService: vi.fn(async ({ publicId }) => ({ publicId, resourceType: "image" })),
}));
vi.mock("./agreement.pdf.js", () => ({ createPdf: vi.fn(async () => Buffer.from("%PDF-")) }));

const URL = `${api}/seller-portal/onboarding`;
const SECRET = "test-secret";
const HOOK_SECRET = "hook-secret";
const AMOUNT = 4788000;
const tag = crypto.randomBytes(4).toString("hex");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const ids = {};
let agent;
let remote; // what the fake Razorpay says about a payment
let orderCount = 0;
let orderPayments = []; // what the fake Razorpay lists for an order

// Stands in for api.razorpay.com
const fakeFetch = vi.fn(async (url, options) => {
  if (url.endsWith("/orders")) {
    orderCount += 1;
    const { amount, currency } = JSON.parse(options.body);
    return Response.json({ id: `order_${tag}${orderCount}`, amount, currency });
  }
  const order = url.match(/\/orders\/(\w+)\/payments$/)?.[1];
  if (order) return Response.json({ items: orderPayments.filter((item) => item.order_id === order) });
  return Response.json(remote);
});

const payments = () => prisma.payment.findMany({ where: { agreementId: ids.agreement } });
const audits = async () =>
  prisma.auditLog.findMany({ where: { entity: "Payment", entityId: { in: (await payments()).map((p) => p.id) } } });
const clearAudit = async () =>
  prisma.auditLog.deleteMany({ where: { id: { in: (await audits()).map((row) => row.id) } } });
const onboardingStatus = async () =>
  (await prisma.sellerOnboarding.findUnique({ where: { id: ids.onboarding } })).status;
const start = () => agent.post(`${URL}/payment`);
const verify = (orderId, paymentId, secret = SECRET) =>
  agent.post(`${URL}/payment/verify`).send({
    razorpay_order_id: orderId,
    razorpay_payment_id: paymentId,
    razorpay_signature: crypto.createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"),
  });
const pay = async (changes = {}) => {
  const { orderId } = (await start()).body.data;
  remote = { id: `pay_${tag}`, order_id: orderId, amount: AMOUNT, currency: "INR", status: "captured", ...changes };
  return orderId;
};

beforeAll(async () => {
  vi.stubGlobal("fetch", fakeFetch);
  const email = `pay.${tag}@test.local`;
  const user = await prisma.user.create({
    data: {
      name: `Pay ${tag}`, email, role: "SELLER",
      sellerProfile: { create: { sellerName: "Pay", mobileNumber: "9876543210", contactEmail: email } },
    },
    include: { sellerProfile: true },
  });
  ids.user = user.id;
  ids.onboarding = (await prisma.sellerOnboarding.create({
    data: { sellerProfileId: user.sellerProfile.id, createdById: user.id, status: "PAYMENT_PENDING" },
  })).id;
  ids.template = (await prisma.agreementTemplate.create({
    data: { version: crypto.randomInt(1_000_000, 2_000_000_000), title: tag, body: "" },
  })).id;
  ids.agreement = (await prisma.agreement.create({
    data: {
      onboardingId: ids.onboarding, activeKey: ids.onboarding, templateId: ids.template,
      status: "SIGNED", content: tag, contentHash: sha256(tag), totalAmount: AMOUNT,
    },
  })).id;

  const token = crypto.randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60_000) },
  });
  agent = request.agent(app);
  expect((await agent.post(`${URL}/session`).send({ token })).status).toBe(200);
});

beforeEach(async () => {
  env.razorpayKeyId = "rzp_test_key";
  env.razorpayKeySecret = SECRET;
  env.razorpayWebhookSecret = HOOK_SECRET;
  orderPayments = [];
  fakeFetch.mockClear();
  await clearAudit();
  await prisma.payment.deleteMany({ where: { agreementId: ids.agreement } });
  await prisma.onboardingEvent.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "PAYMENT_PENDING" } });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await clearAudit();
  await prisma.paymentWebhookEvent.deleteMany({ where: { id: { startsWith: `evt_${tag}` } } });
  await prisma.userSession.deleteMany({ where: { sess: { path: ["onboardingId"], equals: ids.onboarding } } });
  await prisma.payment.deleteMany({ where: { agreementId: ids.agreement } });
  await prisma.agreement.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.onboardingEvent.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.sellerOnboarding.deleteMany({ where: { id: ids.onboarding } });
  await prisma.agreementTemplate.deleteMany({ where: { id: ids.template } });
  await prisma.user.deleteMany({ where: { id: ids.user } });
  await prisma.$disconnect();
});

describe("starting a payment", () => {
  it("needs an onboarding session", async () => {
    expect((await request(app).get(`${URL}/payment`)).status).toBe(401);
    expect((await request(app).post(`${URL}/payment`)).status).toBe(401);
  });

  it("uses the agreement amount, ignores the request body and never exposes the secret", async () => {
    const res = await start().send({ amount: 1 });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ keyId: "rzp_test_key", amount: AMOUNT, currency: "INR" });
    expect(JSON.parse(fakeFetch.mock.calls[0][1].body)).toMatchObject({ amount: AMOUNT, receipt: ids.agreement });
    expect(JSON.stringify(res.body)).not.toContain(SECRET);
    expect((await agent.get(`${URL}/payment`)).body.data).toMatchObject({ amount: AMOUNT, paymentStatus: "CREATED" });
  });

  it("gives the same order for a double click and a later retry", async () => {
    const [a, b] = await Promise.all([start(), start()]);
    const c = await start();
    expect([a.status, b.status, c.status]).toEqual([200, 200, 200]);
    expect(new Set([a, b, c].map((res) => res.body.data.orderId)).size).toBe(1);
    expect(await payments()).toHaveLength(1);
  });

  it("is refused at another step, without keys, or when Razorpay is down, and saves nothing", async () => {
    fakeFetch.mockRejectedValueOnce(new Error("down"));
    expect((await start()).status).toBe(502);
    env.razorpayKeySecret = undefined;
    expect((await start()).status).toBe(503);
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "PASSWORD_PENDING" } });
    expect((await start()).status).toBe(409);
    expect(await payments()).toEqual([]);
  });
});

describe("verifying a payment", () => {
  it("records a captured payment and moves to the password step, once", async () => {
    const orderId = await pay();
    const results = await Promise.all([verify(orderId, remote.id), verify(orderId, remote.id)]);
    results.push(await verify(orderId, remote.id));
    for (const res of results) {
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ status: "PASSWORD_PENDING", paymentStatus: "CAPTURED", confirmed: true });
    }
    expect(await payments()).toMatchObject([{ status: "CAPTURED", gatewayPaymentId: remote.id, amount: AMOUNT }]);
    expect(await prisma.onboardingEvent.count({ where: { onboardingId: ids.onboarding } })).toBe(1);
    expect((await start()).status).toBe(409);
  });

  it("rejects a forged signature, another order and bad input", async () => {
    const orderId = await pay();
    fakeFetch.mockClear();
    expect((await verify(orderId, remote.id, "wrong")).status).toBe(400);
    expect((await verify("order_other", remote.id)).status).toBe(404);
    expect((await agent.post(`${URL}/payment/verify`).send({})).status).toBe(400);
    expect(fakeFetch).not.toHaveBeenCalled();
    expect(await onboardingStatus()).toBe("PAYMENT_PENDING");
  });

  it.each([
    ["wrong amount", { amount: 100 }, 409],
    ["wrong currency", { currency: "USD" }, 409],
    ["wrong order", { order_id: "order_other" }, 409],
    ["failed", { status: "failed" }, 402],
    ["not captured yet", { status: "authorized" }, 202],
  ])("does not move the seller on: %s", async (_, changes, status) => {
    const orderId = await pay(changes);
    expect((await verify(orderId, remote.id)).status).toBe(status);
    expect(await onboardingStatus()).toBe("PAYMENT_PENDING");
    expect(await payments()).toMatchObject([{ status: "CREATED", gatewayPaymentId: null }]);
  });

  it("keeps the payment record when the onboarding is no longer waiting for it", async () => {
    const orderId = await pay();
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "AGREEMENT_PENDING" } });
    expect((await verify(orderId, remote.id)).body.data.status).toBe("AGREEMENT_PENDING");
    expect(await payments()).toMatchObject([{ status: "CAPTURED" }]);
  });
});

describe("webhook", () => {
  let eventCount = 0;
  const nextId = () => `evt_${tag}_${(eventCount += 1)}`;
  const send = (event, payload, { id = nextId(), secret = HOOK_SECRET } = {}) => {
    // Unusual spacing proves that the raw bytes are checked, not re-encoded JSON
    const body = JSON.stringify({ event, payload }, null, 3);
    return request(app).post(`${api}/webhooks/razorpay`)
      .set("Content-Type", "application/json")
      .set("X-Razorpay-Event-Id", id)
      .set("X-Razorpay-Signature", crypto.createHmac("sha256", secret).update(body).digest("hex"))
      .send(body);
  };
  const captured = (entity = remote, options) => send("payment.captured", { payment: { entity } }, options);
  const event = (id) => prisma.paymentWebhookEvent.findUnique({ where: { id } });

  it("confirms a payment when the browser never came back, and works before or after verify", async () => {
    const orderId = await pay();
    expect((await captured()).status).toBe(200);
    expect(await onboardingStatus()).toBe("PASSWORD_PENDING");
    expect((await verify(orderId, remote.id)).body.data.confirmed).toBe(true);
    expect((await captured()).status).toBe(200);
    expect(await payments()).toMatchObject([{ status: "CAPTURED", gatewayPaymentId: remote.id }]);
    expect(await prisma.onboardingEvent.count({ where: { onboardingId: ids.onboarding } })).toBe(1);
    expect(await audits()).toEqual([]);
  });

  it("rejects a bad signature, a missing event id and a missing secret, and stores nothing", async () => {
    await pay();
    const id = nextId();
    expect((await captured(remote, { id, secret: "wrong" })).status).toBe(400);
    expect((await captured(remote, { id: "" })).status).toBe(400);
    env.razorpayWebhookSecret = undefined;
    expect((await captured(remote, { id })).status).toBe(503);
    expect(await event(id)).toBeNull();
    expect(await onboardingStatus()).toBe("PAYMENT_PENDING");
  });

  it("handles each event once, but retries one that failed", async () => {
    await pay();
    const id = nextId();
    const refund = { refund: { entity: { id: "rfnd_1", amount: AMOUNT } }, payment: { entity: { ...remote, amount_refunded: AMOUNT } } };
    expect((await send("refund.processed", refund, { id })).status).toBe(500); // before the payment is known
    expect((await event(id)).processedAt).toBeNull();
    await captured();
    expect((await send("refund.processed", refund, { id })).status).toBe(200);
    expect(await payments()).toMatchObject([{ status: "REFUNDED", refundReference: "rfnd_1", activeKey: null }]);
    expect((await send("refund.processed", refund, { id })).status).toBe(200);
    expect((await audits()).map((row) => row.action)).toEqual(["payment.refunded"]);
  });

  it("keeps the payment captured after a partial refund", async () => {
    await pay();
    await captured();
    await send("refund.processed", { refund: { entity: { id: "rfnd_2", amount: 100 } }, payment: { entity: { ...remote, amount_refunded: 100 } } });
    expect(await payments()).toMatchObject([{ status: "CAPTURED", refundReference: "rfnd_2", activeKey: ids.agreement }]);
  });

  it("lets a failed attempt be paid later, and ignores a late failure", async () => {
    const orderId = await pay();
    const failed = { payment: { entity: { ...remote, id: "pay_failed", status: "failed" } } };
    await send("payment.failed", failed);
    expect(await payments()).toMatchObject([{ status: "FAILED" }]);
    expect((await start()).body.data.orderId).toBe(orderId);
    await captured();
    await send("payment.failed", failed);
    expect(await payments()).toMatchObject([{ status: "CAPTURED" }]);
  });

  it("flags a second payment once for a refund", async () => {
    await pay();
    await captured();
    await captured({ ...remote, id: "pay_second" });
    await captured({ ...remote, id: "pay_second" });
    expect(await payments()).toMatchObject([{ gatewayPaymentId: remote.id }]);
    expect(await audits()).toMatchObject([{ action: "payment.duplicate", after: { gatewayPaymentId: "pay_second", amount: AMOUNT } }]);
  });

  it("accepts but does not act on a wrong amount, unknown orders and other events", async () => {
    await pay();
    expect((await captured({ ...remote, amount: 100 })).status).toBe(200);
    expect((await captured({ ...remote, order_id: "order_unknown" })).status).toBe(200);
    expect((await send("payment.authorized", { payment: { entity: remote } })).status).toBe(200);
    expect(await onboardingStatus()).toBe("PAYMENT_PENDING");
  });
});

describe("recovery without a webhook", () => {
  it("finds a missed payment on the timer", async () => {
    await pay();
    await recoverUnpaidPayments();
    expect(await onboardingStatus()).toBe("PAYMENT_PENDING");
    orderPayments = [{ ...remote, id: "pay_failed", status: "failed" }, remote];
    await recoverUnpaidPayments();
    await recoverUnpaidPayments();
    expect(await onboardingStatus()).toBe("PASSWORD_PENDING");
    expect(await payments()).toMatchObject([{ status: "CAPTURED", gatewayPaymentId: remote.id }]);
  });

  it("does not ask for the money again when the seller comes back and clicks Pay", async () => {
    await pay();
    orderPayments = [remote];
    expect((await start()).status).toBe(409);
    expect(await onboardingStatus()).toBe("PASSWORD_PENDING");
  });
});

describe("signing an agreement with nothing to pay", () => {
  it("skips the payment step", async () => {
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "AGREEMENT_PENDING" } });
    await prisma.agreement.update({
      where: { id: ids.agreement },
      data: { status: "PENDING", totalAmount: 0, otpHash: sha256("123456"), otpExpiresAt: new Date(Date.now() + 60_000) },
    });
    const res = await agent.post(`${URL}/agreement/sign`).send({
      agreementId: ids.agreement, contentHash: sha256(tag), signerName: "Test Seller", accepted: true, otp: "123456",
    });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe("PASSWORD_PENDING");
    expect(await onboardingStatus()).toBe("PASSWORD_PENDING");
  });
});
