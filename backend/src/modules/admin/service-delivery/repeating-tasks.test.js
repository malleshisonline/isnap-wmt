// Integration tests: the job that creates repeating tasks, and the regular employee
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { createDueTasks } from "./repeating-tasks.service.js";

const tag = `rt${Date.now().toString(36)}`;
const users = [];
const ids = {};
const as = {};
const employee = {};
const tagged = { endsWith: tag };
const day = (text) => new Date(`${text}T00:00:00Z`);

// Always limited to this test's service, so real schedules in the database are never touched. 10:00 in India.
const run = (date) => createDueTasks({ now: new Date(`${date}T04:30:00Z`), deliveryId: ids.delivery });
const tasks = () => prisma.task.findMany({ where: { deliveryId: ids.delivery }, orderBy: { createdAt: "asc" }, include: { assignments: true } });
const days = async () => (await tasks()).map((task) => task.generationKey.slice(-10));
const saved = () => prisma.taskSchedule.findUnique({ where: { id: ids.schedule } });

const makeSchedule = async (data = {}) => {
  ids.schedule = (await prisma.taskSchedule.create({
    data: {
      deliveryId: ids.delivery, generationKey: `key:${tag}`, title: "Check orders", instructions: "Look", priority: "HIGH", dueDays: 1,
      repeat: "DAILY", startDate: day("2027-01-01"), endDate: day("2027-12-31"), ...data,
    },
  })).id;
};
const setEmployee = async (who, name, status = 200, schedule = ids.schedule) => {
  const res = await as[who].patch(`${api}/purchased-services/${ids.item}/schedules/${schedule}`).send({ employeeId: name && employee[name] });
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  return res.body.service;
};
const setStatus = (id, accountStatus) => prisma.user.update({ where: { id }, data: { accountStatus } });

const inbox = (name) => prisma.notification.findMany({ where: { userId: ids[name] }, orderBy: { createdAt: "asc" } });

const clearWork = async () => {
  await prisma.notification.deleteMany({ where: { userId: { in: users } } });
  const task = { delivery: { orderItem: { serviceName: tagged } } };
  await prisma.taskAssignment.deleteMany({ where: { task } });
  await prisma.task.deleteMany({ where: task });
  await prisma.taskSchedule.deleteMany({ where: { delivery: task.delivery } });
};

beforeAll(async () => {
  const kam = await prisma.department.create({ data: { name: `KAM ${tag}` } });
  const other = await prisma.department.create({ data: { name: `Other ${tag}` } });
  Object.assign(ids, { kam: kam.id, other: other.id });
  const group = await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } });
  const service = await prisma.service.create({
    data: {
      name: `Kam ${tag}`, serviceCode: `K_${tag}`, groupId: group.id, departmentId: kam.id,
      pricingPlans: { create: { code: "P", name: "P", basis: "FLAT", billingCycle: "ONE_TIME" } },
    },
    include: { pricingPlans: true },
  });
  for (const [name, role, departmentId] of [
    ["manager", "MANAGER", kam.id], ["otherManager", "MANAGER", other.id], ["asha", "EMPLOYEE", kam.id], ["outsider", "EMPLOYEE", other.id],
  ]) {
    const user = await makeUser({ name, role, tag, departmentId, track: users });
    ids[name] = user.id;
    employee[name] = user.employee.id;
    as[name] = await loginAs(user);
  }
  const seller = await makeUser({ name: "Seller", role: "SELLER", tag, track: users });
  ids.seller = seller.id;
  const profile = await prisma.sellerProfile.create({
    data: {
      userId: seller.id, sellerName: "Seller", businessName: `Shop ${tag}`, mobileNumber: "9876543210", contactEmail: seller.email,
      onboarding: { create: { createdById: seller.id, status: "COMPLETED", completedAt: new Date() } },
    },
  });
  const order = await prisma.serviceOrder.create({ data: { sellerProfileId: profile.id, status: "AGREED" } });
  ids.item = (await prisma.serviceOrderItem.create({
    data: { orderId: order.id, serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: service.name },
  })).id;
  ids.delivery = (await prisma.serviceDelivery.create({
    data: { orderItemId: ids.item, departmentId: kam.id, startDate: day("2027-01-01"), generatedById: ids.manager },
  })).id;
});

beforeEach(clearWork);

// Matches on the tag, never on ids: Prisma ignores an undefined id and would delete every row
afterAll(async () => {
  const mine = { serviceName: tagged };
  await clearWork();
  await prisma.serviceDelivery.deleteMany({ where: { orderItem: mine } });
  await prisma.serviceOrder.deleteMany({ where: { items: { some: mine } } });
  await prisma.sellerOnboarding.deleteMany({ where: { createdById: { in: users } } });
  await prisma.pricingPlan.deleteMany({ where: { service: { serviceCode: tagged } } });
  await prisma.service.deleteMany({ where: { serviceCode: tagged } });
  await prisma.serviceGroup.deleteMany({ where: { name: tagged } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.department.deleteMany({ where: { name: tagged } });
  await prisma.$disconnect();
});

describe("the daily job", () => {
  it("creates one task a day, also when it runs again or twice at once", async () => {
    await makeSchedule();
    expect(await run("2027-01-01")).toBe(1);
    expect(await run("2027-01-01")).toBe(0);
    const together = await Promise.all([run("2027-01-02"), run("2027-01-02"), run("2027-01-02")]);
    expect(together.reduce((a, b) => a + b)).toBe(1);
    expect(await run("2027-01-03")).toBe(0); // Sunday
    expect(await run("2027-01-04")).toBe(1);
    expect(await days()).toEqual(["2027-01-01", "2027-01-02", "2027-01-04"]);
    // Saturday + 1 working day = Monday
    expect((await tasks())[1]).toMatchObject({
      title: "Check orders", instructions: "Look", status: "UNASSIGNED", departmentId: ids.kam, startDate: day("2027-01-02"), dueDate: day("2027-01-04"),
    });
  });

  it("uses the Indian day, not the UTC day", async () => {
    await makeSchedule();
    await createDueTasks({ now: new Date("2027-01-04T19:00:00Z"), deliveryId: ids.delivery }); // 00:30 on the 5th in India
    expect(await days()).toEqual(["2027-01-05"]);
  });

  it("creates one task after downtime, with a deadline from today", async () => {
    await makeSchedule({ repeat: "WEEKLY", weekDays: [1], dueDays: 0, checkedOn: day("2027-01-02") });
    expect(await run("2027-01-07")).toBe(1);
    expect((await tasks())[0]).toMatchObject({ generationKey: `key:${tag}:2027-01-04`, dueDate: day("2027-01-07") });
  });

  it("stops after the plan's term and waits for the start date", async () => {
    await makeSchedule({ startDate: day("2027-01-05"), endDate: day("2027-01-06") });
    for (const date of ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"]) await run(date);
    expect(await days()).toEqual(["2027-01-05", "2027-01-06"]);
  });

  it("pauses while the seller is suspended and doesn't make up for those days", async () => {
    await makeSchedule({ repeat: "WEEKLY", weekDays: [1, 5] });
    await setStatus(ids.seller, "SUSPENDED");
    expect(await run("2027-01-04")).toBe(0);
    await setStatus(ids.seller, "ACTIVE");
    expect(await run("2027-01-05")).toBe(0);
    expect(await run("2027-01-08")).toBe(1);
  });
});

describe("the regular employee", () => {
  it("gets each new task and still accepts or rejects it", async () => {
    await makeSchedule();
    const service = await setEmployee("manager", "asha");
    expect(service.schedules[0]).toMatchObject({ id: ids.schedule, assignee: { id: employee.asha, available: true } });
    await run("2027-01-01");
    const [task] = await tasks();
    expect(task).toMatchObject({ status: "ASSIGNED", assigneeId: employee.asha });
    expect(task.assignments).toMatchObject([{ status: "PENDING", assignedById: ids.manager, activeKey: task.id }]);
    expect((await as.asha.post(`${api}/tasks/${task.id}/reject`).send({ reason: "Busy" })).status).toBe(200);

    await setEmployee("manager", null);
    await run("2027-01-02");
    expect((await tasks()).map((t) => t.status)).toEqual(["REJECTED", "UNASSIGNED"]);
  });

  it("gets one message for all of the day's tasks, and none when the job runs again", async () => {
    for (const key of ["a", "b", "c"]) await makeSchedule({ generationKey: `${key}:${tag}`, assigneeId: employee.asha, assigneeSetById: ids.manager });
    await makeSchedule({ generationKey: `nobody:${tag}` });
    expect(await run("2027-01-01")).toBe(4);
    expect(await run("2027-01-01")).toBe(0);
    expect(await inbox("asha")).toMatchObject([{ type: "TASK_ASSIGNED", title: "3 tasks assigned to you", path: "tasks/all-tasks" }]);
    expect(await inbox("manager")).toEqual([]);

    await run("2027-01-02");
    expect(await inbox("asha")).toHaveLength(2);
  });

  it("leaves the task unassigned when they are suspended or moved to another team", async () => {
    await makeSchedule();
    await setEmployee("manager", "asha");
    await setStatus(ids.asha, "SUSPENDED");
    await run("2027-01-01");
    await setStatus(ids.asha, "ACTIVE");
    await prisma.employee.update({ where: { id: employee.asha }, data: { departmentId: ids.other } });
    await run("2027-01-02");
    const res = await as.manager.get(`${api}/purchased-services/${ids.item}`);
    expect(res.body.service.schedules[0].assignee.available).toBe(false);
    await prisma.employee.update({ where: { id: employee.asha }, data: { departmentId: ids.kam } });
    expect((await tasks()).map((t) => t.status)).toEqual(["UNASSIGNED", "UNASSIGNED"]);
    expect(await inbox("asha")).toEqual([]);
  });

  it("can only be set by the department's manager, to someone of the department", async () => {
    await makeSchedule();
    await setEmployee("manager", "outsider", 400);
    await setEmployee("otherManager", "outsider", 404);
    await setEmployee("asha", "asha", 403);
    await setEmployee("manager", "asha", 404, "unknown");
    expect((await saved()).assigneeId).toBeNull();
  });
});
