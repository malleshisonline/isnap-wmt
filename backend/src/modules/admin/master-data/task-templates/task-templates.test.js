// Integration tests for task templates: rules, department limits and permissions
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../app.js";
import { prisma } from "../../../../config/db.js";
import { api, loginAs, makeUser } from "../../../../test/helpers.js";

const URL = `${api}/master-data/task-templates`;
const tag = `tt${Date.now().toString(36)}`;
const users = [];
const ids = {};
const as = {};

const send = async (who, method, path, body, status = 200) => {
  const res = await as[who][method](`${URL}${path}`).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res.body;
};
const task = (data) => ({
  title: "Collect documents", priority: "HIGH", dueDays: 2, scope: "PER_SERVICE", repeat: "NONE", ...data,
});
const addTask = async (data, status = 201, who = "manager", service = ids.launch) =>
  send(who, "post", `/services/${service}/tasks`, task(data), status);
const tasksOf = async (who = "manager") => (await send(who, "get", `/services/${ids.launch}`)).service.tasks;

beforeAll(async () => {
  const group = await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } });
  const segment = await prisma.marketplaceSegment.create({ data: { name: `Seg ${tag}`, code: `SEG_${tag}` } });
  const marketplace = (name) =>
    prisma.marketplace.create({ data: { name: `${name} ${tag}`, code: `${name}_${tag}`, segmentId: segment.id } });
  const [flipkart, amazon, other] = [await marketplace("FK"), await marketplace("AZ"), await marketplace("OT")];
  const catalog = await prisma.department.create({ data: { name: `Catalog ${tag}` } });
  const kam = await prisma.department.create({ data: { name: `KAM ${tag}` } });
  const service = (name, departmentId, marketplaces) =>
    prisma.service.create({
      data: {
        name: `${name} ${tag}`, serviceCode: `${name}_${tag}`, groupId: group.id, departmentId,
        needsMarketplaces: marketplaces.length > 0,
        marketplaces: { create: marketplaces.map(({ id }) => ({ marketplaceId: id })) },
      },
    });
  Object.assign(ids, {
    launch: (await service("Launch", catalog.id, [flipkart, amazon])).id,
    plain: (await service("Plain", catalog.id, [])).id,
    kam: (await service("Kam", kam.id, [amazon])).id,
    flipkart: flipkart.id, amazon: amazon.id, other: other.id,
  });

  // No appRole: they get the system roles, so this also checks the grants added by the migration
  const login = async (name, role, departmentId) =>
    loginAs(await makeUser({ name, role, tag, departmentId, track: users }));
  as.admin = await login("Admin", "ADMIN");
  as.manager = await login("Catalog Manager", "MANAGER", catalog.id);
  as.kamManager = await login("Kam Manager", "MANAGER", kam.id);
  as.employee = await login("Employee", "EMPLOYEE", catalog.id);
  const seller = await makeUser({ name: "Seller", role: "SELLER", tag, track: users });
  // A seller can only log in once their profile exists
  await prisma.sellerProfile.create({
    data: { userId: seller.id, sellerName: "Seller", mobileNumber: "9876543210", contactEmail: `${tag}@seller.local` },
  });
  as.seller = await loginAs(seller);
  as.anon = request(app);
});

// Matches on the tag, never on ids: Prisma ignores an undefined id and would delete every row
afterAll(async () => {
  const tagged = { endsWith: tag };
  await prisma.service.deleteMany({ where: { serviceCode: tagged } }); // its templates go with it
  await prisma.marketplace.deleteMany({ where: { code: tagged } });
  await prisma.marketplaceSegment.deleteMany({ where: { code: tagged } });
  await prisma.serviceGroup.deleteMany({ where: { name: tagged } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.department.deleteMany({ where: { name: tagged } });
  await prisma.$disconnect();
});

describe("task templates", () => {
  it("creates the template with the first task and keeps only one, even at the same moment", async () => {
    expect(await tasksOf()).toEqual([]);
    await Promise.all([addTask({ title: "A", sortOrder: 2 }), addTask({ title: "B", sortOrder: 1 })]);
    expect((await tasksOf()).map((t) => t.title)).toEqual(["B", "A"]);
    expect(await prisma.taskTemplate.count({ where: { serviceId: ids.launch } })).toBe(1);
    await expect(
      prisma.taskTemplate.create({ data: { serviceId: ids.launch, activeKey: ids.launch } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("saves recurrence and drops values that don't belong to the choice", async () => {
    const weekly = await addTask({ title: "Weekly", repeat: "WEEKLY", weekDays: [5, 1, 5], monthDay: 9 });
    expect(weekly.task).toMatchObject({ repeat: "WEEKLY", weekDays: [1, 5], monthDay: null });
    const monthly = await addTask({ title: "Monthly", repeat: "MONTHLY", monthDay: 31, weekDays: [2] });
    expect(monthly.task).toMatchObject({ weekDays: [], monthDay: 31 });
    const common = await addTask({ title: "Common", marketplaceIds: [ids.amazon] });
    expect(common.task.marketplaces).toEqual([]);
  });

  it("rejects incomplete or impossible rules", async () => {
    await addTask({ title: " " }, 400);
    await addTask({ dueDays: -1 }, 400);
    await addTask({ dueDays: 1.5 }, 400);
    await addTask({ repeat: "WEEKLY" }, 400);
    await addTask({ repeat: "WEEKLY", weekDays: [7] }, 400); // Sunday
    await addTask({ repeat: "MONTHLY" }, 400);
    await addTask({ repeat: "MONTHLY", monthDay: 32 }, 400);
    await addTask({ templateId: "x" }, 400);
  });

  it("limits a task to marketplaces the service offers", async () => {
    const { task: saved } = await addTask({ title: "Brand registry", scope: "PER_MARKETPLACE", marketplaceIds: [ids.amazon] });
    expect(saved.marketplaces.map((m) => m.id)).toEqual([ids.amazon]);
    await addTask({ scope: "PER_MARKETPLACE", marketplaceIds: [ids.other] }, 400);
    await addTask({ scope: "PER_MARKETPLACE" }, 400, "manager", ids.plain); // service without marketplaces

    // A marketplace the service drops later can stay on the task, but nothing new can be added
    await prisma.serviceMarketplace.deleteMany({ where: { serviceId: ids.launch, marketplaceId: ids.amazon } });
    const change = (marketplaceIds, status) =>
      send("manager", "patch", `/tasks/${saved.id}`, task({ title: "Registry", scope: "PER_MARKETPLACE", marketplaceIds }), status);
    expect((await change([ids.amazon, ids.flipkart], 200)).task.marketplaces).toHaveLength(2);
    await change([ids.other], 400);
    await expect(prisma.marketplace.delete({ where: { id: ids.amazon } })).rejects.toMatchObject({ code: "P2003" });
  });

  it("edits, deactivates and records every change", async () => {
    const first = (await tasksOf()).find((t) => t.title === "B");
    const { task: edited } = await send("manager", "patch", `/tasks/${first.id}`, task({ title: "Renamed", priority: "LOW", dueDays: 0 }));
    expect(edited).toMatchObject({ title: "Renamed", priority: "LOW", dueDays: 0 });

    const row = async () => (await send("manager", "get", "")).services.find((s) => s.id === ids.launch);
    const before = await row();
    await send("manager", "patch", `/tasks/${first.id}/status`, { status: "INACTIVE" });
    expect((await row()).fixedTasks).toBe(before.fixedTasks - 1);
    expect((await row()).recurringTasks).toBe(2);
    expect(await prisma.auditLog.count({ where: { entityId: first.id } })).toBe(3);
  });
});

describe("access", () => {
  const listed = async (who) => (await send(who, "get", "")).services.map((s) => s.id);

  it("shows a manager only their own department's services", async () => {
    expect((await listed("manager")).sort()).toEqual([ids.launch, ids.plain].sort());
    expect(await listed("kamManager")).toEqual([ids.kam]);
    expect(await listed("admin")).toEqual(expect.arrayContaining([ids.launch, ids.kam]));
  });

  it("answers 404 for another department's service and tasks", async () => {
    const [{ id }] = await tasksOf();
    await send("kamManager", "get", `/services/${ids.launch}`, undefined, 404);
    await addTask({}, 404, "kamManager");
    await send("kamManager", "patch", `/tasks/${id}`, task(), 404);
    await send("kamManager", "patch", `/tasks/${id}/status`, { status: "ACTIVE" }, 404);
    await addTask({ title: "By admin" }, 201, "admin");
  });

  it("is closed to employees, sellers and visitors", async () => {
    for (const [who, status] of [["employee", 403], ["seller", 403], ["anon", 401]]) {
      await send(who, "get", "", undefined, status);
      await addTask({}, status, who);
    }
  });

  it("is the only master data a manager sees, apart from the states in the seller form", async () => {
    const { services } = await send("manager", "get", "");
    expect(services.map((s) => s.id).sort()).toEqual([ids.launch, ids.plain].sort());
    for (const path of ["services", "service-groups", "segments", "marketplaces", "categories", "states/options"]) {
      expect((await as.manager.get(`${api}/master-data/${path}`)).status, path).toBe(403);
    }
    expect((await as.manager.get(`${api}/master-data/states`)).status).toBe(200);
    expect((await as.manager.post(`${api}/master-data/states`).send({ name: "x" })).status).toBe(403);
    expect((await as.seller.get(`${api}/master-data/states`)).status).toBe(403);
    expect((await as.admin.get(`${api}/master-data/services`)).status).toBe(200);
  });

  it("shows employees no master data, apart from the states in the seller form", async () => {
    for (const path of ["services", "service-groups", "segments", "marketplaces", "categories", "states/options"]) {
      expect((await as.employee.get(`${api}/master-data/${path}`)).status, path).toBe(403);
    }
    expect((await as.employee.get(`${api}/master-data/states`)).status).toBe(200);
  });

  it("does not let a manager change prices or services", async () => {
    const res = await as.manager.patch(`${api}/master-data/services/${ids.launch}`).send({ name: "x" });
    expect(res.status).toBe(403);
  });
});
