import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { sendMail } from "../../../services/email.service.js";
import { readPrivateFile, uploadFileService } from "../../admin/uploads/uploads.service.js";
import { createPdf } from "./agreement.pdf.js";
import { api } from "../../../test/helpers.js";

// No real emails from tests
vi.mock("../../../services/email.service.js", async (original) => ({ ...(await original()), sendMail: vi.fn() }));

// No Cloudinary calls and no browser either
vi.mock("../../admin/uploads/uploads.service.js", async (original) => ({
  ...(await original()),
  uploadFileService: vi.fn(async ({ publicId }) => ({ publicId: `agreements/${publicId}`, resourceType: "image" })),
  readPrivateFile: vi.fn(async () => Buffer.from("%PDF-stored")),
  deleteFileService: vi.fn(async () => {}),
}));
vi.mock("./agreement.pdf.js", () => ({ createPdf: vi.fn(async () => Buffer.from("%PDF-created")) }));

const URL = `${api}/seller-portal/onboarding`;
const tag = crypto.randomBytes(4).toString("hex");
const ids = {};
let agent;

const makeService = (key, data = {}) =>
  prisma.service.create({
    data: {
      name: `${key} ${tag}`,
      serviceCode: `${key}_${tag}`.toUpperCase(),
      groupId: ids.group,
      departmentId: ids.department,
      gstRateBps: 1800,
      needsMarketplaces: true,
      marketplaces: { create: ids.marketplaces.map((marketplaceId) => ({ marketplaceId })) },
      ...data,
    },
  });

const plan = (code, data) => ({
  code, name: code, basis: "PER_MARKETPLACE", billingCycle: "ONE_TIME", ...data,
});

beforeAll(async () => {
  const [national, quick] = await Promise.all(
    ["NAT", "QC"].map((code, sortOrder) =>
      prisma.marketplaceSegment.create({ data: { code: `${code}_${tag}`, name: `${code} ${tag}`, sortOrder } })),
  );
  ids.segments = [national.id, quick.id];

  const makeMarketplace = (name, segmentId, status = "ACTIVE") =>
    prisma.marketplace.create({
      data: { name: `${name} ${tag}`, code: `${name}_${tag}`, segmentId, status },
    });
  const marketplaces = [
    await makeMarketplace("AMZ", national.id),
    await makeMarketplace("BLK", quick.id),
    await makeMarketplace("OFF", national.id, "INACTIVE"),
  ];
  ids.marketplaces = marketplaces.map((item) => item.id);

  ids.group = (await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } })).id;
  ids.department = (await prisma.department.create({ data: { name: `Dept ${tag}` } })).id;

  await makeService("launch", {
    sortOrder: 0,
    inclusions: ["First", "Second"],
    pricingPlans: { create: [plan("STANDARD", {
      rates: { create: [
        { unitAmount: 500000 },
        { segmentId: quick.id, unitAmount: 1100000, turnaround: "Up to 60 days" },
      ] },
    })] },
  });
  await makeService("kam", {
    sortOrder: 1,
    pricingPlans: { create: [
      plan("SUBSCRIPTION", { billingCycle: "MONTHLY", termMonths: 12, sortOrder: 0, rates: { create: [{ unitAmount: 1600000 }] } }),
      plan("COMMISSION", {
        basis: "GMV_COMMISSION", billingCycle: "MONTHLY", termMonths: 36, depositAmount: 2900000, sortOrder: 1,
        commissionSlabs: { create: [
          { minMonthlyGmv: 3000000001n, commissionBps: 200 },
          { minMonthlyGmv: 0n, commissionBps: 1000 },
        ] },
      }),
      plan("RETIRED", { status: "INACTIVE" }),
    ] },
  });
  await makeService("catalogue", {
    sortOrder: 2,
    pricingPlans: { create: [plan("STANDARD", { basis: "PER_SKU", rates: { create: [{ unitAmount: 15000 }] } })] },
  });
  // None of these may be offered
  await makeService("inactive", { status: "INACTIVE", pricingPlans: { create: [plan("STANDARD")] } });
  await makeService("nogst", { gstRateBps: null, pricingPlans: { create: [plan("STANDARD")] } });
  await makeService("noplan");

  const user = await prisma.user.create({
    data: {
      name: `Seller ${tag}`,
      email: `seller.${tag}@test.local`,
      role: "SELLER",
      sellerProfile: { create: { sellerName: "Test", mobileNumber: "9876543210", contactEmail: `seller.${tag}@test.local` } },
    },
    include: { sellerProfile: true },
  });
  ids.user = user.id;
  ids.onboarding = (await prisma.sellerOnboarding.create({
    data: { sellerProfileId: user.sellerProfile.id, createdById: user.id, status: "SERVICE_SELECTION" },
  })).id;

  const token = crypto.randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  agent = request.agent(app);
  expect((await agent.post(`${URL}/session`).send({ token })).status).toBe(200);
});

afterAll(async () => {
  await prisma.userSession.deleteMany({ where: { sess: { path: ["onboardingId"], equals: ids.onboarding } } });
  await prisma.agreement.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.onboardingEvent.deleteMany({ where: { onboardingId: ids.onboarding } });
  await prisma.sellerOnboarding.deleteMany({ where: { id: ids.onboarding } });
  await prisma.serviceOrder.deleteMany({ where: { sellerProfile: { userId: ids.user } } });
  await prisma.user.deleteMany({ where: { id: ids.user } });
  await prisma.pricingPlan.deleteMany({ where: { service: { groupId: ids.group } } });
  await prisma.service.deleteMany({ where: { groupId: ids.group } });
  await prisma.serviceGroup.deleteMany({ where: { id: ids.group } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.marketplace.deleteMany({ where: { id: { in: ids.marketplaces } } });
  await prisma.marketplaceSegment.deleteMany({ where: { id: { in: ids.segments } } });
  await prisma.$disconnect();
});

const loadGroup = async () => {
  const res = await agent.get(`${URL}/services`);
  expect(res.status).toBe(200);
  return res.body.data.groups.find((group) => group.id === ids.group);
};

describe("GET /onboarding/services", () => {
  it("lists only services that are active, have GST and have an active plan", async () => {
    const group = await loadGroup();
    expect(group.services.map((service) => service.name)).toEqual([`launch ${tag}`, `kam ${tag}`, `catalogue ${tag}`]);
    expect(group.services[0]).toMatchObject({ gstRateBps: 1800, inclusions: ["First", "Second"] });
  });

  it("groups active marketplaces by segment and gives each segment its rate", async () => {
    const [launch] = (await loadGroup()).services;
    const [national, quick] = ids.segments;
    expect(launch.segments.map((s) => [s.id, s.marketplaces.map((m) => m.id)])).toEqual([
      [national, [ids.marketplaces[0]]],
      [quick, [ids.marketplaces[1]]],
    ]);
    expect(launch.pricingPlans[0].rates).toEqual([
      { segmentId: national, unitAmount: 500000, turnaround: null },
      { segmentId: quick, unitAmount: 1100000, turnaround: "Up to 60 days" },
    ]);
  });

  it("offers both KAM plans, with the deposit and ordered commission slabs", async () => {
    const [subscription, commission, ...rest] = (await loadGroup()).services[1].pricingPlans;
    expect(rest).toEqual([]);
    expect(subscription).toMatchObject({ code: "SUBSCRIPTION", termMonths: 12, depositAmount: null });
    expect(subscription.rates.map((rate) => rate.unitAmount)).toEqual([1600000, 1600000]);
    expect(commission).toMatchObject({
      code: "COMMISSION", termMonths: 36, depositAmount: 2900000, rates: [],
      commissionSlabs: [
        { minMonthlyGmv: 0, commissionBps: 1000 },
        { minMonthlyGmv: 3000000001, commissionBps: 200 },
      ],
    });
  });

  it("needs an onboarding session and the service selection step", async () => {
    expect((await request(app).get(`${URL}/services`)).status).toBe(401);
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "BUSINESS_INFO" } });
    expect((await agent.get(`${URL}/services`)).status).toBe(409);
  });
});

describe("GET /onboarding/agreement without a saved order", () => {
  it("asks the seller to select services", async () => {
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "AGREEMENT_PENDING" } });
    const res = await agent.get(`${URL}/agreement`);
    expect(res.status).toBe(409);
    expect(res.body.message).toBe("Select your services first");
  });
});

describe("PUT /onboarding/services", () => {
  const save = (selections) => agent.put(`${URL}/services`).send({ selections });
  const orders = () => prisma.serviceOrder.findMany({
    where: { sellerProfile: { userId: ids.user } },
    include: { items: { include: { charges: true, commissionSlabs: true, marketplaces: true } } },
  });
  let launch, kam, catalogue, amazon, blinkit, inactiveMarketplace;

  beforeAll(async () => {
    await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "SERVICE_SELECTION" } });
    [launch, kam, catalogue] = (await loadGroup()).services;
    [amazon, blinkit, inactiveMarketplace] = ids.marketplaces.map((marketplaceId) => ({ marketplaceId }));
  });

  const pick = (service, marketplaces, planIndex = 0) => ({
    serviceId: service.id, pricingPlanId: service.pricingPlans[planIndex].id, marketplaces,
  });

  it("rejects bad selections and saves nothing", async () => {
    const bad = [
      [],
      [pick(launch, [])],
      [pick(launch, [amazon, amazon])],
      [pick(launch, [amazon]), pick(launch, [blinkit])],
      [pick(launch, [inactiveMarketplace])],
      [pick(catalogue, [amazon])],
      [pick(catalogue, [{ ...amazon, skuCount: 0 }])],
      [{ ...pick(launch, [amazon]), pricingPlanId: kam.pricingPlans[0].id }],
      [{ ...pick(launch, [amazon]), serviceId: "missing" }],
      [{ ...pick(launch, [amazon]), price: 1 }],
    ];
    for (const selections of bad) expect((await save(selections)).status).toBe(400);
    expect(await orders()).toEqual([]);
    const { status } = await prisma.sellerOnboarding.findUnique({ where: { id: ids.onboarding } });
    expect(status).toBe("SERVICE_SELECTION");
  });

  it("saves the order with server prices and moves to the agreement step", async () => {
    const res = await save([
      pick(launch, [amazon, blinkit]),
      pick(catalogue, [{ ...amazon, skuCount: 100 }, { ...blinkit, skuCount: 200 }]),
      pick(kam, [amazon], 1),
    ]);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: "AGREEMENT_PENDING",
      summary: {
        oneTime: { amount: 6100000, gst: 1098000, total: 7198000 },
        monthly: { total: 0 },
        refundableDeposit: 2900000,
        payableNow: 10098000,
        hasCommission: true,
      },
    });

    const [order, ...others] = await orders();
    expect(others).toEqual([]);
    expect(order.status).toBe("CONFIRMED");
    expect(order.items.flatMap((item) => item.charges)).toHaveLength(5);
    expect(order.items.flatMap((item) => item.commissionSlabs)).toHaveLength(2);
  });

  it("replaces the selection, and keeps agreed prices when the catalogue changes", async () => {
    const [before] = await orders();
    const res = await save([pick(kam, [amazon, blinkit])]);
    expect(res.body.data.summary).toMatchObject({ payableNow: 0, monthly: { total: 3776000 } });

    await prisma.pricingRate.updateMany({ where: { planId: kam.pricingPlans[0].id }, data: { unitAmount: 1 } });
    const [order, ...others] = await orders();
    expect(others).toEqual([]);
    expect(order.id).toBe(before.id);
    expect(order.items).toHaveLength(1);
    expect(order.items[0].charges.map((line) => line.amount)).toEqual([1600000n, 1600000n]);
  });

  describe("agreement", () => {
    const load = () => agent.get(`${URL}/agreement`);
    const sign = ({ id, contentHash }, otp) =>
      agent.post(`${URL}/agreement/sign`).send({ agreementId: id, contentHash, signerName: "Test Seller", accepted: true, otp });
    const getCode = async () => {
      expect((await agent.post(`${URL}/agreement/otp`)).status).toBe(200);
      return sendMail.mock.lastCall[0].text.match(/\d{6}/)[0];
    };
    const upload = ({ id, contentHash }, file, fields = {}) =>
      Object.entries({ agreementId: id, contentHash, signerName: "Test Seller", accepted: "true", ...fields })
        .reduce((req, [key, value]) => req.field(key, value), agent.post(`${URL}/agreement/upload`))
        .attach("file", Buffer.from(file), { filename: "signed.pdf", contentType: "application/pdf" });
    const download = () => agent.get(`${URL}/agreement/download`).buffer(true).parse((res, done) => {
      let text = "";
      res.on("data", (chunk) => { text += chunk; }).on("end", () => done(null, text));
    });
    const saved = () => prisma.agreement.findUnique({ where: { id: second.id } });
    let first, second;

    it("is created once from the saved order", async () => {
      const [a, b] = await Promise.all([load(), load()]);
      expect([a.status, b.status]).toEqual([200, 200]);
      first = a.body.data;
      expect(b.body.data.id).toBe(first.id);
      expect(first).toMatchObject({
        status: "PENDING", totalAmount: 0, summary: { payableNow: 0, monthly: { total: 3776000 } },
      });
      expect(first.content).toContain(`kam ${tag} - SUBSCRIPTION`);

      const [order] = await orders();
      const saved = await prisma.agreement.findMany({ where: { onboardingId: ids.onboarding } });
      expect(saved.map((row) => row.orderId)).toEqual([order.id]);
    });

    it("is replaced when the seller changes services, and the old one cannot be signed", async () => {
      const otp = await getCode();
      expect((await save([pick(launch, [amazon, blinkit]), pick(kam, [amazon], 1)])).status).toBe(200);
      expect((await sign(first, otp)).status).toBe(409);

      second = (await load()).body.data;
      expect(second.id).not.toBe(first.id);
      expect(second).toMatchObject({
        totalAmount: 4788000, summary: { payableNow: 4788000, refundableDeposit: 2900000, hasCommission: true },
      });
      expect((await prisma.agreement.findUnique({ where: { id: first.id } })).status).toBe("VOID");
    });

    it("locks the order when signed", async () => {
      const otp = await getCode();
      expect((await sign(second, otp === "111111" ? "222222" : "111111")).status).toBe(400);
      expect((await orders())[0].status).toBe("CONFIRMED");

      // Signing still counts when the PDF cannot be stored
      uploadFileService.mockRejectedValueOnce(new Error("Cloudinary is down"));
      const res = await sign(second, otp);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("PAYMENT_PENDING");
      expect(await saved()).toMatchObject({ status: "SIGNED", signatureMethod: "OTP", pdfPublicId: null });
      const profile = await prisma.sellerProfile.findUnique({ where: { userId: ids.user } });
      expect(profile).toMatchObject({ isContracted: true, contractedAt: expect.any(Date) });
      expect((await orders())[0].status).toBe("AGREED");
      expect((await load()).body.data).toMatchObject({ status: "SIGNED", totalAmount: 4788000 });
      expect((await save([pick(launch, [amazon])])).status).toBe(409);
    });

    it("stores the signed PDF once, then serves the stored copy", async () => {
      expect((await download()).body).toBe("%PDF-created");
      expect((await saved()).pdfPublicId).toBe(`agreements/${second.id}-signed`);
      createPdf.mockClear();
      expect((await download()).body).toBe("%PDF-stored");
      expect(readPrivateFile).toHaveBeenCalledWith({ publicId: `agreements/${second.id}-signed`, format: "pdf" });
      expect(createPdf).not.toHaveBeenCalled();
      expect((await upload(second, "%PDF-late")).status).toBe(409);
    });

    it("accepts an uploaded copy signed on paper", async () => {
      // Back to an unsigned agreement
      await prisma.sellerOnboarding.update({ where: { id: ids.onboarding }, data: { status: "AGREEMENT_PENDING" } });
      await prisma.serviceOrder.updateMany({ where: { sellerProfile: { userId: ids.user } }, data: { status: "CONFIRMED" } });
      await prisma.agreement.update({ where: { id: second.id }, data: { status: "PENDING", signatureMethod: null, pdfPublicId: null, signedAt: null } });
      uploadFileService.mockClear();

      expect((await upload(second, "not a pdf")).status).toBe(400);
      expect((await upload(second, "%PDF-x", { accepted: "false" })).status).toBe(400);
      expect((await upload(first, "%PDF-x")).status).toBe(409);
      expect(uploadFileService).not.toHaveBeenCalled();

      const res = await upload(second, "%PDF-scan");
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe("PAYMENT_PENDING");
      const row = await saved();
      expect(row).toMatchObject({ status: "SIGNED", signatureMethod: "UPLOAD", signerName: "Test Seller" });
      expect(row.pdfPublicId).toMatch(`agreements/${second.id}-`);
      expect((await orders())[0].status).toBe("AGREED");
      expect((await download()).body).toBe("%PDF-stored");
    });
  });
});
