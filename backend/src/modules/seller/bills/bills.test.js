import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import { sendMail } from "../../../services/email.service.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { addMonths, toBillingDay } from "./bill.dates.js";
import { sendAdminOverdueEmail, sendBillReminder } from "./bill.emails.js";
import { runBilling } from "./billing.service.js";

vi.mock("express-rate-limit", () => ({ default: () => (req, res, next) => next(), rateLimit: () => (req, res, next) => next() }));
vi.mock("../../../services/email.service.js", async (original) => ({ ...(await original()), sendMail: vi.fn() }));

const URL = `${api}/seller-portal/bills`;
const SECRET = "test-secret";
const tag = crypto.randomBytes(4).toString("hex");
const users = [];
const ids = {};
let agent, otherAgent, remote;
let orderCount = 0;

// Stands in for api.razorpay.com
const fakeFetch = vi.fn(async (url, options) => {
  if (url.endsWith("/orders")) {
    orderCount += 1;
    return Response.json({ id: `order_${tag}${orderCount}`, ...JSON.parse(options.body) });
  }
  if (url.endsWith("/payments")) return Response.json({ items: [] });
  return Response.json(remote);
});

const day = (text) => new Date(`${text}T00:00:00Z`);
// Always limited to the test seller, so real sellers in this database are never billed
const run = (text) => runBilling(new Date(`${text}T10:00:00+05:30`), ids.profile);
const bills = () => prisma.monthlyBill.findMany({ where: { sellerProfileId: ids.profile }, orderBy: { number: "asc" } });
const mails = async () => {
  const list = await bills();
  if (!list.length) return [];
  return prisma.emailOutbox.findMany({
    where: { OR: list.map(({ id }) => ({ dedupeKey: { startsWith: `bill:${id}:` } })) },
    orderBy: { createdAt: "asc" },
  });
};
const stages = async () => (await mails()).filter((m) => m.template === "BILL_REMINDER").map((m) => m.data.stage);
const reset = async () => {
  await prisma.emailOutbox.deleteMany({ where: { id: { in: (await mails()).map((mail) => mail.id) } } });
  const list = (await bills()).map((bill) => bill.id);
  const paid = await prisma.payment.findMany({ where: { billId: { in: list } } });
  await prisma.auditLog.deleteMany({ where: { entity: "Payment", entityId: { in: paid.map((p) => p.id) } } });
  await prisma.payment.deleteMany({ where: { billId: { in: list } } });
  await prisma.monthlyBill.deleteMany({ where: { id: { in: list } } });
  await prisma.notification.deleteMany({ where: { userId: { in: users } } });
};

beforeAll(async () => {
  vi.stubGlobal("fetch", fakeFetch);
  const seller = await makeUser({ name: "Bill", role: "SELLER", tag, track: users });
  const other = await makeUser({ name: "Other", role: "SELLER", tag, track: users });
  const makeProfile = (user) => prisma.sellerProfile.create({
    data: { userId: user.id, sellerName: "Bill", mobileNumber: "9876543210", contactEmail: user.email },
  });
  ids.user = seller.id;
  ids.profile = (await makeProfile(seller)).id;
  await makeProfile(other);
  ids.group = (await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } })).id;
  ids.department = (await prisma.department.create({ data: { name: `Dept ${tag}` } })).id;
  ids.order = (await prisma.serviceOrder.create({ data: { sellerProfileId: ids.profile, status: "AGREED" } })).id;

  const addItem = async (key, termMonths, charges) => {
    const service = await prisma.service.create({
      data: {
        name: `${key} ${tag}`, serviceCode: `${key}_${tag}`, groupId: ids.group, departmentId: ids.department,
        pricingPlans: { create: [{ code: "P", name: "P", basis: "FLAT", billingCycle: "MONTHLY" }] },
      },
      include: { pricingPlans: true },
    });
    await prisma.serviceOrderItem.create({
      data: {
        orderId: ids.order, serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: key, termMonths,
        charges: { create: charges.map(([type, amount]) => ({
          type, description: `${key} ${type}`, unitAmount: amount, quantity: 1, amount, gstRateBps: 1800, gstAmount: amount * 0.18,
        })) },
      },
    });
  };
  // Different terms, plus a one-time charge that must never be billed monthly
  await addItem("KAM", 12, [["MONTHLY", 1600000], ["ONE_TIME", 500000]]);
  await addItem("ADS", 2, [["MONTHLY", 100000]]);

  ids.onboarding = (await prisma.sellerOnboarding.create({
    // 20:00 UTC on the 30th is already the 31st in India
    data: { sellerProfileId: ids.profile, createdById: seller.id, status: "COMPLETED", completedAt: new Date("2027-01-30T20:00:00Z") },
  })).id;
  ids.template = (await prisma.agreementTemplate.create({
    data: { version: crypto.randomInt(1_000_000, 2_000_000_000), title: tag, body: "" },
  })).id;
  await prisma.agreement.create({
    data: {
      onboardingId: ids.onboarding, activeKey: ids.onboarding, templateId: ids.template, orderId: ids.order,
      status: "SIGNED", content: tag, contentHash: tag, totalAmount: 0,
    },
  });
  agent = await loginAs(seller);
  otherAgent = await loginAs(other);
});

beforeEach(async () => {
  env.razorpayKeyId = "rzp_test_key";
  env.razorpayKeySecret = SECRET;
  env.razorpayWebhookSecret = SECRET;
  sendMail.mockClear();
  await reset();
  await prisma.user.update({ where: { id: ids.user }, data: { accountStatus: "ACTIVE" } });
});

afterAll(async () => {
  vi.unstubAllGlobals();
  await reset();
  await prisma.paymentWebhookEvent.deleteMany({ where: { id: { startsWith: `evt_${tag}` } } });
  await prisma.agreement.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.agreementTemplate.deleteMany({ where: { id: ids.template } });
  await prisma.sellerOnboarding.deleteMany({ where: { id: ids.onboarding } });
  await prisma.serviceOrder.deleteMany({ where: { id: ids.order } });
  for (const id of users) await prisma.userSession.deleteMany({ where: { sess: { path: ["userId"], equals: id } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.pricingPlan.deleteMany({ where: { service: { groupId: ids.group } } });
  await prisma.service.deleteMany({ where: { groupId: ids.group } });
  await prisma.serviceGroup.deleteMany({ where: { id: ids.group } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.$disconnect();
});

describe("billing dates", () => {
  it("uses Indian days and keeps month ends", () => {
    expect(toBillingDay(new Date("2027-01-30T18:29:59Z"))).toEqual(day("2027-01-30"));
    expect(toBillingDay(new Date("2027-01-30T18:30:00Z"))).toEqual(day("2027-01-31"));
    expect(addMonths(day("2027-01-31"), 1)).toEqual(day("2027-02-28"));
    expect(addMonths(day("2027-01-31"), 2)).toEqual(day("2027-03-31"));
    expect(addMonths(day("2027-12-15"), 2)).toEqual(day("2028-02-15"));
  });
});

describe("creating bills", () => {
  it("bills each month once, even when the job runs twice at the same time", async () => {
    await Promise.all([run("2027-01-31"), run("2027-01-31")]);
    await run("2027-02-27");
    expect(await bills()).toMatchObject([{
      number: 1, periodStart: day("2027-01-31"), periodEnd: day("2027-02-27"), dueDate: day("2027-02-07"),
      amount: 1700000, gstAmount: 306000, totalAmount: 2006000, status: "DUE",
    }]);
    await run("2027-02-28");
    expect((await bills())[1]).toMatchObject({ number: 2, periodStart: day("2027-02-28"), periodEnd: day("2027-03-30") });
  });

  it("drops a service when its term ends, then stops after the last month", async () => {
    await run("2027-04-01"); // month 3: only the 12-month service is left
    await run("2027-12-31"); // month 12
    expect(await bills()).toMatchObject([{ number: 3, amount: 1600000 }, { number: 12, amount: 1600000 }]);
    expect((await run("2028-01-31")).issued).toBe(0);
  });

  it("does not bill or remind a suspended seller, or charge for those months later", async () => {
    await prisma.user.update({ where: { id: ids.user }, data: { accountStatus: "SUSPENDED" } });
    expect(await run("2027-02-05")).toEqual({ issued: 0, reminders: 0 });
    await prisma.user.update({ where: { id: ids.user }, data: { accountStatus: "ACTIVE" } });
    await run("2027-04-05");
    expect((await bills()).map((bill) => bill.number)).toEqual([3]);
  });
});

describe("reminders", () => {
  it("are queued once per stage, daily while overdue, and stop after payment", async () => {
    const days = ["01-31", "01-31", "02-01", "02-04", "02-05", "02-07", "02-08", "02-08", "02-09"];
    for (const date of days) await run(`2027-${date}`);
    expect(await stages()).toEqual(["issued", "soon", "due", "overdue", "overdue"]);
    const inApp = await prisma.notification.findMany({ where: { userId: ids.user }, orderBy: { createdAt: "asc" } });
    expect(inApp).toHaveLength(5);
    expect(inApp[0]).toMatchObject({ type: "BILL_REMINDER", path: "bills", title: "Your iSnap monthly bill of ₹20,060.00" });
    const admins = await prisma.user.count({ where: { role: "ADMIN", accountStatus: "ACTIVE" } });
    expect((await mails()).filter((mail) => mail.template === "BILL_OVERDUE_ADMIN")).toHaveLength(admins);

    await prisma.monthlyBill.updateMany({ where: { sellerProfileId: ids.profile }, data: { status: "PAID" } });
    await run("2027-02-10");
    expect(await stages()).toHaveLength(5);
  });

  it("tell the seller what to pay, and are not sent when the bill was just paid", async () => {
    await run("2027-01-31");
    const [bill] = await bills();
    const mail = (stage) => ({ to: "s@test.local", data: { billId: bill.id, stage } });
    for (const stage of ["issued", "soon", "due", "overdue"]) await sendBillReminder(mail(stage));
    await sendAdminOverdueEmail(mail());
    expect(sendMail).toHaveBeenCalledTimes(5);
    const { subject, text } = sendMail.mock.calls[1][0];
    expect(subject).toBe("Reminder: ₹20,060.00 is due on 07 Feb 2027");
    expect(text).toContain("31 Jan 2027 to 27 Feb 2027");
    expect(text).toContain("/seller/bills");

    sendMail.mockClear();
    await prisma.monthlyBill.update({ where: { id: bill.id }, data: { status: "PAID" } });
    await sendBillReminder(mail("overdue"));
    await sendAdminOverdueEmail(mail());
    expect(sendMail).not.toHaveBeenCalled();
  });
});

describe("paying a bill", () => {
  const sign = (text) => crypto.createHmac("sha256", SECRET).update(text).digest("hex");
  const start = async () => {
    await run("2027-01-31");
    const [bill] = await bills();
    const res = await agent.post(`${URL}/${bill.id}/pay`);
    expect(res.status).toBe(200);
    remote = { id: `pay_${tag}${orderCount}`, order_id: res.body.data.orderId, amount: 2006000, currency: "INR", status: "captured" };
    return { bill, checkout: res.body.data };
  };
  const verify = (bill, who = agent) => who.post(`${URL}/${bill.id}/verify`).send({
    razorpay_order_id: remote.order_id, razorpay_payment_id: remote.id, razorpay_signature: sign(`${remote.order_id}|${remote.id}`),
  });
  const webhook = (event, payload, id) => {
    const body = JSON.stringify({ event, payload });
    return request(app).post(`${api}/webhooks/razorpay`).set("Content-Type", "application/json")
      .set("X-Razorpay-Event-Id", `evt_${tag}_${id}`).set("X-Razorpay-Signature", sign(body)).send(body);
  };

  it("shows the seller their bill and records the payment once", async () => {
    const { bill, checkout } = await start();
    expect(checkout.amount).toBe(2006000);
    expect((await agent.post(`${URL}/${bill.id}/pay`)).body.data.orderId).toBe(checkout.orderId);

    const [first, second] = await Promise.all([verify(bill), verify(bill)]);
    expect([first.status, second.status]).toEqual([200, 200]);
    const [listed] = (await agent.get(URL)).body.data.bills;
    expect(listed).toMatchObject({ id: bill.id, status: "PAID", isOverdue: false, paymentId: remote.id, totalAmount: 2006000 });
    expect([...listed.services].sort()).toEqual(["ADS", "KAM"]);
    expect(listed.lines.map((line) => [line.description, line.amount]).sort()).toEqual([["ADS MONTHLY", 100000], ["KAM MONTHLY", 1600000]]);
    expect((await agent.post(`${URL}/${bill.id}/pay`)).status).toBe(409);
  });

  it("is confirmed by the webhook alone, and a full refund cancels the bill", async () => {
    await start();
    expect((await webhook("payment.captured", { payment: { entity: remote } }, 1)).status).toBe(200);
    expect(await bills()).toMatchObject([{ status: "PAID", paidAt: expect.any(Date) }]);
    await webhook("refund.processed", {
      payment: { entity: { ...remote, amount_refunded: remote.amount } }, refund: { entity: { id: "rfnd_1", amount: remote.amount } },
    }, 2);
    expect(await bills()).toMatchObject([{ status: "CANCELLED" }]);
    expect((await run("2027-02-10")).reminders).toBe(0);
  });

  it("does not accept a wrong amount", async () => {
    const { bill } = await start();
    remote.amount = 100;
    expect((await verify(bill)).status).toBe(409);
    expect(await bills()).toMatchObject([{ status: "DUE" }]);
  });

  it("is limited to the seller's own bills", async () => {
    const { bill } = await start();
    expect((await request(app).get(URL)).status).toBe(401);
    expect((await otherAgent.get(URL)).body.data.bills).toEqual([]);
    expect((await otherAgent.post(`${URL}/${bill.id}/pay`)).status).toBe(404);
    expect((await verify(bill, otherAgent)).status).toBe(404);
  });
});
