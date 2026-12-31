import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { addDays, toBillingDay } from "../bills/bill.dates.js";

const URL = `${api}/seller-portal/tasks`;
const tag = crypto.randomBytes(4).toString("hex");
const today = toBillingDay(new Date());
const users = [];
const ids = {};
let seller, other;

const taskData = [
  // title, status, progress, days from today
  ["Unassigned", "UNASSIGNED", 0, 5],
  ["Rejected", "REJECTED", 0, 6],
  ["Accepted", "ACCEPTED", 0, 7],
  ["Working", "IN_PROGRESS", 50, 0], // due today is not late
  ["Late", "IN_PROGRESS", 40, -1],
  ["Done late", "COMPLETED", 100, -3],
  ["Cancelled", "CANCELLED", 0, -2],
];

beforeAll(async () => {
  ids.department = (await prisma.department.create({ data: { name: `STasks ${tag}` } })).id;
  ids.group = (await prisma.serviceGroup.create({ data: { name: `STasks ${tag}` } })).id;
  const makeService = (name) => prisma.service.create({
    data: {
      name: `${name} ${tag}`, serviceCode: `${name}_${tag}`, groupId: ids.group, departmentId: ids.department,
      pricingPlans: { create: { code: "P", name: "P", basis: "FLAT", billingCycle: "ONE_TIME" } },
    },
    include: { pricingPlans: true },
  });
  const segment = await prisma.marketplaceSegment.create({ data: { name: `STasks ${tag}`, code: `SEG_${tag}` } });
  const marketplace = await prisma.marketplace.create({
    data: { name: `Shop ${tag}`, code: `SHOP_${tag}`, segmentId: segment.id, logoUrl: "https://files.test/logo.png" },
  });
  const services = [await makeService("Launch"), await makeService("Waiting")];

  const makeSeller = async (name, status) => {
    const user = await makeUser({ name, role: "SELLER", tag, track: users });
    const profile = await prisma.sellerProfile.create({
      data: {
        userId: user.id, sellerName: name, mobileNumber: "9876543210", contactEmail: user.email,
        onboarding: { create: { createdById: user.id, status: "COMPLETED", completedAt: new Date() } },
      },
    });
    const order = await prisma.serviceOrder.create({
      data: {
        sellerProfileId: profile.id, status,
        items: { create: services.map((service) => ({
          serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: service.name,
          marketplaces: { create: { marketplaceId: marketplace.id } },
        })) },
      },
      include: { items: true },
    });
    return { user, item: (index) => order.items.find((item) => item.serviceId === services[index].id).id };
  };
  const mine = await makeSeller("Mine", "AGREED");
  const theirs = await makeSeller("Theirs", "DRAFT"); // not agreed, so nothing is purchased yet
  Object.assign(ids, { launch: mine.item(0), waiting: mine.item(1), theirs: theirs.item(0) });

  const delivery = await prisma.serviceDelivery.create({
    data: { orderItemId: ids.launch, departmentId: ids.department, startDate: today, generatedById: mine.user.id },
  });
  const itemMarketplace = await prisma.serviceOrderItemMarketplace.findFirst({ where: { orderItemId: ids.launch } });
  await prisma.task.createMany({
    data: taskData.map(([title, status, progress, days]) => ({
      title, status, progress, deliveryId: delivery.id, departmentId: ids.department, priority: "MEDIUM", instructions: "internal note",
      orderItemMarketplaceId: title === "Working" ? itemMarketplace.id : null,
      startDate: today, dueDate: addDays(today, days), completedAt: status === "COMPLETED" ? new Date() : null,
    })),
  });
  [seller, other] = await Promise.all([mine.user, theirs.user].map(loginAs));
});

// Matches on the tag, never on ids: Prisma ignores an undefined id and would delete every row
afterAll(async () => {
  const tagged = { endsWith: tag };
  const orderItem = { service: { serviceCode: tagged } };
  await prisma.task.deleteMany({ where: { delivery: { orderItem } } });
  await prisma.serviceDelivery.deleteMany({ where: { orderItem } });
  await prisma.serviceOrder.deleteMany({ where: { items: { some: orderItem } } });
  await prisma.pricingPlan.deleteMany({ where: orderItem });
  await prisma.service.deleteMany({ where: { serviceCode: tagged } });
  await prisma.marketplace.deleteMany({ where: { code: tagged } });
  await prisma.marketplaceSegment.deleteMany({ where: { code: tagged } });
  await prisma.serviceGroup.deleteMany({ where: { name: tagged } });
  await prisma.sellerOnboarding.deleteMany({ where: { createdById: { in: users } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.department.deleteMany({ where: { name: tagged } });
  await prisma.$disconnect();
});

describe("seller task progress", () => {
  it("shows every purchased service with counts and progress, without cancelled tasks", async () => {
    const { services, overall } = (await seller.get(URL)).body.data;
    expect(overall).toEqual({ total: 6, completed: 1, progress: 31 });
    expect(services).toHaveLength(2);
    expect(services.find((s) => s.id === ids.launch)).toMatchObject({
      name: `Launch ${tag}`, code: `Launch_${tag}`, total: 6, progress: 31, counts: { NEW: 3, IN_PROGRESS: 1, DELAYED: 1, COMPLETED: 1 },
    });
    expect(services.find((s) => s.id === ids.waiting)).toMatchObject({ startDate: null, total: 0, progress: 0, counts: null });
  });

  it("lists a service's tasks with the seller's labels, open ones first", async () => {
    const res = await seller.get(`${URL}/${ids.launch}`);
    expect(res.body.data.tasks.map((t) => [t.title, t.status])).toEqual([
      ["Late", "DELAYED"], ["Working", "IN_PROGRESS"], ["Unassigned", "NEW"], ["Rejected", "NEW"], ["Accepted", "NEW"], ["Done late", "COMPLETED"],
    ]);
    // Nothing internal is sent
    expect(Object.keys(res.body.data.tasks[0]).sort()).toEqual(["completedAt", "dueDate", "id", "marketplace", "progress", "status", "title"]);
    expect((await seller.get(`${URL}/${ids.waiting}`)).body.data.tasks).toEqual([]);
  });

  it("sends each marketplace with its name and logo, for the service and its tasks", async () => {
    const marketplace = { name: `Shop ${tag}`, logoUrl: "https://files.test/logo.png" };
    const { services } = (await seller.get(URL)).body.data;
    expect(services.map((s) => s.marketplaces)).toEqual([[marketplace], [marketplace]]);
    const { tasks } = (await seller.get(`${URL}/${ids.launch}`)).body.data;
    expect(tasks.find((t) => t.title === "Working").marketplace).toEqual(marketplace);
    expect(tasks.find((t) => t.title === "Late").marketplace).toBeNull();
  });

  it("filters by the seller's labels, matching the counts", async () => {
    const titles = async (status) =>
      (await seller.get(`${URL}/${ids.launch}?status=${status}`)).body.data.tasks.map((t) => t.title);
    expect(await titles("NEW")).toEqual(["Unassigned", "Rejected", "Accepted"]);
    expect(await titles("IN_PROGRESS")).toEqual(["Working"]);
    expect(await titles("DELAYED")).toEqual(["Late"]);
    expect(await titles("COMPLETED")).toEqual(["Done late"]);
    expect((await seller.get(`${URL}/${ids.launch}?status=REJECTED`)).status).toBe(400);
  });

  it("pages through long lists", async () => {
    const { tasks, pagination } = (await seller.get(`${URL}/${ids.launch}?page=2&limit=4`)).body.data;
    expect(tasks.map((t) => t.title)).toEqual(["Accepted", "Done late"]);
    expect(pagination).toEqual({ page: 2, limit: 4, total: 6, totalPages: 2 });
    expect((await seller.get(`${URL}/${ids.launch}?limit=500`)).status).toBe(400);
  });

  it("never shows another seller's work, or a service that is not agreed yet", async () => {
    expect((await other.get(URL)).body.data).toEqual({ services: [], overall: { total: 0, completed: 0, progress: 0 } });
    expect((await other.get(`${URL}/${ids.launch}`)).status).toBe(404);
    expect((await other.get(`${URL}/${ids.theirs}`)).status).toBe(404);
  });
});
