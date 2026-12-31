// Integration tests for the service catalogue: segments, marketplaces, services and plans
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../../../config/db.js";
import { api, loginAs, makeUser } from "../../../../test/helpers.js";

const URL = `${api}/master-data`;
const tag = Date.now().toString(36);
const codeTag = tag.toUpperCase(); // the API stores codes in capitals
const users = [];
const ids = {};
let admin;

const send = async (method, path, body, status = 200) => {
  const res = await admin[method](`${URL}${path}`).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res.body;
};
const standard = (rates, data = {}) => ({
  code: "STANDARD", name: "Standard", basis: "PER_MARKETPLACE", billingCycle: "ONE_TIME", rates, ...data,
});
const getService = async () => (await send("get", `/services/${ids.service}`)).service;

beforeAll(async () => {
  admin = await loginAs(await makeUser({ name: "Catalogue Admin", role: "ADMIN", tag, track: users }));
  ids.department = (await prisma.department.create({ data: { name: `Dept ${tag}` } })).id;
  ids.group = (await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } })).id;
});

// Matches on the tag, never on ids: Prisma ignores an undefined id, so if setup failed early
// a filter such as { groupId: undefined } would delete every row in the table.
afterAll(async () => {
  const group = { name: `Group ${tag}` };
  await prisma.serviceOrder.deleteMany({ where: { sellerProfile: { user: { id: { in: users } } } } });
  await prisma.pricingPlan.deleteMany({ where: { service: { group } } });
  await prisma.service.deleteMany({ where: { group } });
  await prisma.serviceGroup.deleteMany({ where: group });
  await prisma.department.deleteMany({ where: { name: `Dept ${tag}` } });
  await prisma.marketplace.deleteMany({ where: { code: { endsWith: codeTag } } });
  await prisma.marketplaceSegment.deleteMany({ where: { code: { endsWith: codeTag } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

// The steps build on each other, in the order an admin would do them
describe("service catalogue", () => {
  it("creates segments, and marketplaces inside them", async () => {
    for (const key of ["NAT", "QC"]) {
      const { segment } = await send("post", "/segments", { name: `${key} ${tag}`, code: `${key}_${tag}` }, 201);
      const { marketplace } = await send("post", "/marketplaces",
        { name: `M ${key} ${tag}`, code: `M${key}_${tag}`, segmentId: segment.id }, 201);
      expect(marketplace.segment.id).toBe(segment.id);
      ids[key] = { segment: segment.id, marketplace: marketplace.id };
    }
    await send("post", "/marketplaces", { name: "x", code: `X_${tag}`, segmentId: "nope" }, 400);
  });

  it("starts a new service inactive and says what is missing", async () => {
    const { service } = await send("post", "/services",
      { name: `Launch ${tag}`, serviceCode: `L_${tag}`, groupId: ids.group, departmentId: ids.department, inclusions: ["One"] }, 201);
    ids.service = service.id;
    expect(service.status).toBe("INACTIVE");
    const body = await send("patch", `/services/${service.id}/status`, { status: "ACTIVE" }, 409);
    expect(body.details.missing).toHaveLength(2); // GST and a plan
    expect((await getService()).status).toBe("INACTIVE");
  });

  it("goes live only once every offered segment has a price", async () => {
    await send("patch", `/services/${ids.service}`, { gstRateBps: 1800 });
    await send("put", `/services/${ids.service}/marketplaces`,
      { needsMarketplaces: true, marketplaceIds: [ids.NAT.marketplace, ids.QC.marketplace] });
    const { plan } = await send("post", `/services/${ids.service}/plans`,
      standard([{ segmentId: ids.NAT.segment, unitAmount: 500000 }]), 201);
    ids.plan = plan.id;

    const body = await send("patch", `/services/${ids.service}/status`, { status: "ACTIVE" }, 409);
    expect(body.details.missing).toEqual([`Standard: enter a price for QC ${tag}.`]);

    await send("patch", `/plans/${ids.plan}`, standard([
      { segmentId: ids.NAT.segment, unitAmount: 500000 },
      { segmentId: ids.QC.segment, unitAmount: 1100000 },
    ]));
    await send("patch", `/services/${ids.service}/status`, { status: "ACTIVE" });
  });

  it("rolls back a change that would make a live service unsellable", async () => {
    await send("patch", `/services/${ids.service}`, { gstRateBps: null }, 409);
    await send("patch", `/plans/${ids.plan}/status`, { status: "INACTIVE" }, 409);
    await send("patch", `/plans/${ids.plan}`, standard([{ segmentId: ids.NAT.segment, unitAmount: 1 }]), 409);
    const service = await getService();
    expect(service).toMatchObject({ gstRateBps: 1800, missing: [] });
    expect(service.pricingPlans[0].rates.map((rate) => rate.unitAmount)).toEqual(expect.arrayContaining([500000, 1100000]));
  });

  it("does not let a reactivated segment add an unpriced offer to a live service", async () => {
    await send("patch", `/segments/${ids.QC.segment}/status`, { status: "INACTIVE" });
    await send("patch", `/plans/${ids.plan}`, standard([{ segmentId: ids.NAT.segment, unitAmount: 500000 }]));
    await send("patch", `/segments/${ids.QC.segment}/status`, { status: "ACTIVE" }, 409);
    await send("patch", `/plans/${ids.plan}`, standard([{ segmentId: null, unitAmount: 500000 }]));
    await send("patch", `/segments/${ids.QC.segment}/status`, { status: "ACTIVE" });
  });

  it("locks the type of a plan used in an order, but not its price", async () => {
    const seller = await prisma.user.create({
      data: {
        name: `Seller ${tag}`, email: `cat.${tag}@test.local`, role: "SELLER",
        sellerProfile: { create: { sellerName: "Test", mobileNumber: "9876543210", contactEmail: `cat.${tag}@test.local` } },
      },
      include: { sellerProfile: true },
    });
    users.push(seller.id);
    await prisma.serviceOrder.create({
      data: { sellerProfileId: seller.sellerProfile.id, items: { create: { serviceId: ids.service, planId: ids.plan } } },
    });

    const rates = [{ segmentId: null, unitAmount: 700000 }];
    await send("patch", `/plans/${ids.plan}`, standard(rates, { basis: "PER_SKU" }), 409);
    await send("patch", `/plans/${ids.plan}`, standard(rates, { billingCycle: "MONTHLY", termMonths: 12 }), 409);
    const { plan } = await send("patch", `/plans/${ids.plan}`, standard(rates));
    expect(plan).toMatchObject({ inUse: true, rates: [{ unitAmount: 700000 }] });
    await send("delete", `/services/${ids.service}`, undefined, 409);
  });

  it("saves commission slabs above ₹21 crore and rejects a missing ₹0 slab", async () => {
    const commission = (commissionSlabs) => ({
      code: "COMMISSION", name: "Commission", basis: "GMV_COMMISSION", billingCycle: "MONTHLY", termMonths: 36, commissionSlabs,
    });
    await send("post", `/services/${ids.service}/plans`, commission([{ minMonthlyGmv: 100, commissionBps: 100 }]), 400);
    const { plan } = await send("post", `/services/${ids.service}/plans`, commission([
      { minMonthlyGmv: 50_000_000_001, commissionBps: 200 }, { minMonthlyGmv: 0, commissionBps: 1000 },
    ]), 201);
    expect(plan.commissionSlabs.map((slab) => slab.minMonthlyGmv)).toEqual([0, 50_000_000_001]);
  });

  it("limits the sort order of a service group to 10", async () => {
    await send("patch", `/service-groups/${ids.group}`, { sortOrder: 11 }, 400);
    await send("patch", `/service-groups/${ids.group}`, { sortOrder: -1 }, 400);
    const { group } = await send("patch", `/service-groups/${ids.group}`, { sortOrder: 10 });
    expect(group.sortOrder).toBe(10);
  });

  it("refuses to delete records in use, and deletes unused ones", async () => {
    await send("delete", `/service-groups/${ids.group}`, undefined, 409);
    await send("delete", `/marketplaces/${ids.QC.marketplace}`, undefined, 409);
    await send("delete", `/segments/${ids.QC.segment}`, undefined, 409); // has a marketplace

    const { segment } = await send("post", "/segments", { name: `Spare ${tag}`, code: `SP_${tag}` }, 201);
    const rate = await prisma.pricingRate.create({ data: { planId: ids.plan, segmentId: segment.id, unitAmount: 100 } });
    const body = await send("delete", `/segments/${segment.id}`, undefined, 409); // only a price uses it
    expect(body.message).toContain("price");
    await prisma.pricingRate.delete({ where: { id: rate.id } });

    const { marketplace } = await send("post", "/marketplaces",
      { name: `Spare M ${tag}`, code: `SPM_${tag}`, segmentId: segment.id }, 201);
    const { group } = await send("post", "/service-groups", { name: `Spare ${tag}` }, 201);
    const { service } = await send("post", "/services",
      { name: `Spare ${tag}`, serviceCode: `SPS_${tag}`, groupId: group.id, departmentId: ids.department }, 201);
    await send("post", `/services/${service.id}/plans`, standard([{ segmentId: null, unitAmount: 100 }]), 201);

    for (const path of [`/services/${service.id}`, `/service-groups/${group.id}`, `/marketplaces/${marketplace.id}`, `/segments/${segment.id}`]) {
      await send("delete", path);
      await send("get", path, undefined, 404);
    }
  });
});
