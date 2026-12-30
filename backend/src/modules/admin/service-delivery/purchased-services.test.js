// Integration tests: seeing purchased services, previewing and generating tasks
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { addDays, toBillingDay } from "../../seller/bills/bill.dates.js";
import { addWorkingDays, isWorkingDay } from "./working-days.js";

const URL = `${api}/purchased-services`;
const tag = `ps${Date.now().toString(36)}`;
const users = [];
const ids = {};
const as = {};

const today = toBillingDay(new Date());
const start = isWorkingDay(today) ? today : addDays(today, 1);
const text = (day) => day.toISOString().slice(0, 10);

const send = async (who, method, path, body, status = 200) => {
  const res = await as[who][method](`${URL}${path}`).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res.body;
};
const generate = (id, status = 201, who = "manager", startDate = text(start)) =>
  send(who, "post", `/${id}/generate`, { startDate }, status);
const preview = (id, status = 200, startDate = text(start)) =>
  send("manager", "get", `/${id}/preview?startDate=${startDate}`, undefined, status);
const mine = { serviceName: { endsWith: tag } };

const clearWork = async () => {
  const deliveries = await prisma.serviceDelivery.findMany({ where: { orderItem: mine }, select: { id: true } });
  const where = { deliveryId: { in: deliveries.map((d) => d.id) } };
  await prisma.task.deleteMany({ where });
  await prisma.taskSchedule.deleteMany({ where });
  await prisma.auditLog.deleteMany({ where: { entity: "ServiceDelivery", entityId: { in: where.deliveryId.in } } });
  await prisma.serviceDelivery.deleteMany({ where: { orderItem: mine } });
};

beforeAll(async () => {
  const group = await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } });
  const segment = await prisma.marketplaceSegment.create({ data: { name: `Seg ${tag}`, code: `SEG_${tag}` } });
  const marketplaces = [];
  for (const [index, name] of ["FK", "AZ", "JM"].entries()) {
    marketplaces.push(await prisma.marketplace.create({
      data: { name: `${name} ${tag}`, code: `${name}_${tag}`, segmentId: segment.id, sortOrder: index },
    }));
  }
  const catalog = await prisma.department.create({ data: { name: `Catalog ${tag}` } });
  const kam = await prisma.department.create({ data: { name: `KAM ${tag}` } });
  Object.assign(ids, { catalog: catalog.id, kamDepartment: kam.id });

  const task = (title, data) => ({ title, priority: "HIGH", dueDays: 2, scope: "PER_SERVICE", ...data });
  const each = { scope: "PER_MARKETPLACE" };
  const makeService = async (name, departmentId, tasks) => {
    const service = await prisma.service.create({
      data: {
        name: `${name} ${tag}`, serviceCode: `${name}_${tag}`, groupId: group.id, departmentId, needsMarketplaces: true,
        pricingPlans: { create: { code: "P", name: "P", basis: "PER_MARKETPLACE", billingCycle: "ONE_TIME" } },
      },
      include: { pricingPlans: true },
    });
    if (tasks) {
      await prisma.taskTemplate.create({ data: { serviceId: service.id, activeKey: service.id, tasks: { create: tasks } } });
    }
    return service;
  };
  const services = {
    launch: await makeService("Launch", catalog.id, [
      task("Documents", { instructions: "Ask for GST" }), task("Register", each), task("Go live", { ...each, dueDays: 10 }),
      task("Old task", { status: "INACTIVE" }),
    ]),
    empty: await makeService("Empty", catalog.id),
    kam: await makeService("Kam", kam.id, [
      task("Kick-off"), task("Health", { ...each, repeat: "DAILY", dueDays: 0 }), task("Report", { repeat: "MONTHLY", monthDay: 31 }),
    ]),
  };
  ids.launchService = services.launch.id;

  // One seller who finished onboarding and one who hasn't paid yet
  const makeSeller = async (name, status) => {
    const user = await makeUser({ name, role: "SELLER", tag, track: users });
    const profile = await prisma.sellerProfile.create({
      data: {
        userId: user.id, sellerName: name, businessName: `${name} Shop`, mobileNumber: "9876543210", contactEmail: user.email,
        onboarding: { create: { createdById: user.id, status, completedAt: status === "COMPLETED" ? new Date() : null } },
      },
    });
    const order = await prisma.serviceOrder.create({ data: { sellerProfileId: profile.id, status: "AGREED" } });
    const items = {};
    for (const [key, service] of Object.entries(services)) {
      items[key] = (await prisma.serviceOrderItem.create({
        data: {
          orderId: order.id, serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: service.name,
          termMonths: key === "kam" ? 12 : null,
          marketplaces: { create: marketplaces.map(({ id }) => ({ marketplaceId: id, skuCount: 300 })) },
          charges: { create: { type: "ONE_TIME", description: "x", unitAmount: 77777, quantity: 1, amount: 77777, gstRateBps: 1800, gstAmount: 14000 } },
        },
      })).id;
    }
    return { user: user.id, items };
  };
  const paid = await makeSeller("Paid", "COMPLETED");
  ids.seller = paid.user;
  Object.assign(ids, paid.items);
  ids.unpaid = (await makeSeller("Unpaid", "PAYMENT_PENDING")).items.launch;

  const login = async (name, role, departmentId) =>
    loginAs(await makeUser({ name, role, tag, departmentId, track: users }));
  as.admin = await login("Admin", "ADMIN");
  as.manager = await login("Catalog Manager", "MANAGER", catalog.id);
  as.kamManager = await login("Kam Manager", "MANAGER", kam.id);
  as.employee = await login("Employee", "EMPLOYEE", catalog.id);
  as.seller = await loginAs(await prisma.user.findUnique({ where: { id: paid.user } }));
  as.anon = request(app);
});

beforeEach(clearWork);

// Matches on the tag, never on ids: Prisma ignores an undefined id and would delete every row
afterAll(async () => {
  const tagged = { endsWith: tag };
  await clearWork();
  await prisma.serviceOrder.deleteMany({ where: { items: { some: mine } } });
  await prisma.sellerOnboarding.deleteMany({ where: { createdById: { in: users } } });
  await prisma.pricingPlan.deleteMany({ where: { service: { serviceCode: tagged } } });
  await prisma.service.deleteMany({ where: { serviceCode: tagged } });
  await prisma.marketplace.deleteMany({ where: { code: tagged } });
  await prisma.marketplaceSegment.deleteMany({ where: { code: tagged } });
  await prisma.serviceGroup.deleteMany({ where: { name: tagged } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.department.deleteMany({ where: { name: tagged } });
  await prisma.$disconnect();
});

describe("purchased services", () => {
  const listed = async (who, query = "") => (await send(who, "get", `?search=${tag}&limit=50${query}`)).services.map((s) => s.id).sort();

  it("lists only services of sellers who finished onboarding, for the manager's department", async () => {
    expect(await listed("manager")).toEqual([ids.launch, ids.empty].sort());
    expect(await listed("kamManager")).toEqual([ids.kam]);
    expect(await listed("admin")).toEqual([ids.launch, ids.empty, ids.kam].sort());
    await send("manager", "get", `/${ids.unpaid}`, undefined, 404);
    await generate(ids.unpaid, 404);
  });

  it("never returns prices", async () => {
    await generate(ids.launch);
    const bodies = [await send("manager", "get", `?search=${tag}`), await send("manager", "get", `/${ids.launch}`)];
    expect(JSON.stringify(bodies)).not.toMatch(/77777|amount|charges/i);
  });

  it("hides another department's service and is closed to other roles", async () => {
    await send("kamManager", "get", `/${ids.launch}`, undefined, 404);
    await generate(ids.launch, 404, "kamManager");
    for (const [who, status] of [["employee", 403], ["seller", 403], ["anon", 401]]) {
      await send(who, "get", "", undefined, status);
      await generate(ids.launch, status, who);
    }
  });

  it("filters by waiting and generated, with progress", async () => {
    await generate(ids.launch);
    expect(await listed("manager", "&state=WAITING")).toEqual([ids.empty]);
    expect(await listed("manager", "&state=GENERATED")).toEqual([ids.launch]);
    await prisma.task.updateMany({ where: { delivery: { orderItemId: ids.launch }, title: "Documents" }, data: { status: "COMPLETED" } });
    await prisma.task.updateMany({ where: { delivery: { orderItemId: ids.launch }, title: "Go live" }, data: { status: "CANCELLED" } });
    const { services } = await send("manager", "get", `?search=${tag}&state=GENERATED`);
    expect(services[0].progress).toEqual({ total: 4, completed: 1 });
  });
});

describe("generating tasks", () => {
  it("creates exactly what the preview showed, unassigned, and nothing before that", async () => {
    const { preview: shown } = await preview(ids.launch);
    expect(shown.tasks).toHaveLength(7); // 1 common + 2 x 3 marketplaces, the inactive one is left out
    expect(await prisma.serviceDelivery.count({ where: { orderItemId: ids.launch } })).toBe(0);

    const { service } = await generate(ids.launch);
    const facts = (list) => list.map(({ key, title, marketplace, dueDate, status }) => ({ key, title, marketplace, dueDate, status }))
      .sort((a, b) => a.key.localeCompare(b.key));
    expect(facts(service.tasks)).toEqual(facts(shown.tasks));
    expect(service.tasks.every((t) => t.status === "UNASSIGNED")).toBe(true);
    expect(service.tasks.find((t) => t.title === "Go live").dueDate).toBe(addWorkingDays(start, 10).toISOString());
    const saved = await prisma.task.findFirst({ where: { delivery: { orderItemId: ids.launch }, title: "Documents" } });
    expect(saved).toMatchObject({ departmentId: ids.catalog, instructions: "Ask for GST", startDate: start });
  });

  it("generates once, even when two requests arrive together", async () => {
    const answers = await Promise.all([1, 2, 3].map(() =>
      as.manager.post(`${URL}/${ids.launch}/generate`).send({ startDate: text(start) })));
    expect(answers.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    await generate(ids.launch, 409, "admin");
    await preview(ids.launch, 409);
    expect(await prisma.task.count({ where: { delivery: { orderItemId: ids.launch } } })).toBe(7);
  });

  it("keeps repeating tasks as schedules until the plan's term ends", async () => {
    const { service } = await generate(ids.kam, 201, "kamManager");
    // Repeating tasks that are due on the start day come at once, if that is today
    const daily = isWorkingDay(today) ? 3 : 0;
    expect(service.tasks.filter((t) => t.title === "Health")).toHaveLength(daily);
    expect(service.tasks.filter((t) => t.title === "Kick-off")).toHaveLength(1);
    expect(service.schedules).toHaveLength(4); // 3 marketplaces + 1 monthly
    const end = new Date(service.schedules[0].endDate);
    expect(Math.round((end - today) / 86_400_000)).toBeGreaterThanOrEqual(363);
    expect(Math.round((end - today) / 86_400_000)).toBeLessThanOrEqual(365);
  });

  it("does not change generated tasks when the template changes", async () => {
    await generate(ids.launch);
    const definition = { template: { serviceId: ids.launchService }, title: "Documents" };
    await prisma.taskDefinition.updateMany({ where: definition, data: { title: "Changed", priority: "LOW" } });
    const { service } = await send("manager", "get", `/${ids.launch}`);
    expect(service.tasks.find((t) => t.title === "Documents").priority).toBe("HIGH");
    await prisma.taskDefinition.updateMany({ where: { ...definition, title: "Changed" }, data: { title: "Documents", priority: "HIGH" } });
  });

  it("leaves work with its team when the service moves to another department", async () => {
    await generate(ids.launch);
    const move = (departmentId) => prisma.service.update({ where: { id: ids.launchService }, data: { departmentId } });
    await move(ids.kamDepartment);
    await send("manager", "get", `/${ids.launch}`);
    await send("kamManager", "get", `/${ids.launch}`, undefined, 404);
    await move(ids.catalog);
  });

  it("explains why tasks can't be generated", async () => {
    expect((await generate(ids.empty, 409)).message).toMatch(/no active tasks/);
    await generate(ids.launch, 400, "manager", text(addDays(today, -1)));
    expect((await generate(ids.launch, 400, "manager", "2027-02-31")).message).toMatch(/valid start date/);
    await generate(ids.launch, 400, "manager", text(addDays(today, 400)));
    let sunday = today;
    while (isWorkingDay(sunday)) sunday = addDays(sunday, 1);
    expect((await generate(ids.launch, 400, "manager", text(sunday))).message).toMatch(/Sunday/);

    await prisma.user.update({ where: { id: ids.seller }, data: { accountStatus: "SUSPENDED" } });
    expect((await generate(ids.launch, 409)).message).toMatch(/not active/);
    await prisma.user.update({ where: { id: ids.seller }, data: { accountStatus: "ACTIVE" } });
    expect(await prisma.serviceDelivery.count({ where: { orderItem: mine } })).toBe(0);
  });
});
