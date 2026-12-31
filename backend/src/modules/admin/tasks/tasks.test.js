// Integration tests: assigning tasks, working on them, history, manual tasks and moving employees
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { addDays, toBillingDay } from "../../seller/bills/bill.dates.js";
import { encrypt } from "../../../utils/encryption.js";
import { SERVICES_NEEDING_DOCUMENTS } from "../../seller/documents/documents.config.js";
import { SERVICES_NEEDING_PRODUCTS } from "../../seller/products/products.config.js";
import { isWorkingDay } from "../service-delivery/working-days.js";

// No test file ever reaches Cloudinary
vi.mock("../uploads/uploads.service.js", async (original) => ({
  ...(await original()),
  getPrivateFileUrl: vi.fn(({ publicId, download }) => `https://files.test/${publicId}${download ? "?download" : ""}`),
}));

const tag = `tk${Date.now().toString(36)}`;
const users = [];
const ids = {};
const as = {};
const employee = {}; // employee ids by name
const userId = {}; // user ids by name
const today = toBillingDay(new Date());
const workday = isWorkingDay(today) ? today : addDays(today, 1);
const text = (day) => day.toISOString().slice(0, 10);

const send = async (who, method, path, body, status = 200) => {
  const res = await as[who][method](`${api}${path}`).send(body);
  expect(res.status, `${method} ${path} ${JSON.stringify(res.body)}`).toBe(status);
  return res.body;
};
const act = (who, id, action, body = {}, status = 200) => send(who, "post", `/tasks/${id}/${action}`, body, status);
const assign = (taskIds, to, extra = {}, status = 200, who = "manager") =>
  send(who, "post", "/tasks/assign", { taskIds: [taskIds].flat(), employeeId: employee[to], ...extra }, status);
const get = async (who, id) => (await send(who, "get", `/tasks/${id}`)).task;
const list = (who, query = "") => send(who, "get", `/tasks?search=${tag}&limit=50${query}`);
const row = (id) => prisma.task.findUnique({ where: { id }, include: { assignments: { orderBy: { assignedAt: "asc" } } } });

const makeTask = async (title, data = {}) =>
  (await prisma.task.create({
    data: {
      title: `${title} ${tag}`, priority: "MEDIUM", startDate: workday, dueDate: addDays(today, 5),
      deliveryId: ids.delivery, departmentId: ids.catalog, ...data,
    },
  })).id;

const inbox = (id) =>
  prisma.notification.findMany({ where: { userId: id }, orderBy: { createdAt: "asc" }, select: { type: true, title: true, body: true, path: true } });

const clearTasks = async () => {
  await prisma.notification.deleteMany({ where: { userId: { in: users } } });
  const task = { delivery: { orderItem: { serviceName: { endsWith: tag } } } };
  await prisma.taskActivity.deleteMany({ where: { task } });
  await prisma.taskAssignment.deleteMany({ where: { task } });
  await prisma.task.deleteMany({ where: task });
};

beforeAll(async () => {
  ids.catalog = (await prisma.department.create({ data: { name: `Catalog ${tag}` } })).id;
  ids.kam = (await prisma.department.create({ data: { name: `KAM ${tag}` } })).id;
  const group = await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } });
  const segment = await prisma.marketplaceSegment.create({ data: { name: `Seg ${tag}`, code: `SEG_${tag}` } });
  const marketplace = await prisma.marketplace.create({ data: { name: `FK ${tag}`, code: `FK_${tag}`, segmentId: segment.id } });
  const makeService = (name) => prisma.service.create({
    data: {
      name: `${name} ${tag}`, serviceCode: `${name}_${tag}`, groupId: group.id, departmentId: ids.catalog,
      pricingPlans: { create: { code: "P", name: "P", basis: "FLAT", billingCycle: "ONE_TIME" } },
    },
    include: { pricingPlans: true },
  });

  for (const [name, role, department] of [
    ["admin", "ADMIN"], ["manager", "MANAGER", ids.catalog], ["kamManager", "MANAGER", ids.kam],
    ["asha", "EMPLOYEE", ids.catalog], ["ravi", "EMPLOYEE", ids.catalog], ["gone", "EMPLOYEE", ids.catalog], ["kamPerson", "EMPLOYEE", ids.kam],
  ]) {
    const user = await makeUser({ name, role, tag, departmentId: department, track: users });
    as[name] = await loginAs(user);
    userId[name] = user.id;
    employee[name] = (await prisma.employee.findUnique({ where: { userId: user.id } }))?.id;
  }
  await prisma.user.updateMany({ where: { employee: { id: employee.gone } }, data: { accountStatus: "SUSPENDED" } });

  const seller = await makeUser({ name: "Seller", role: "SELLER", tag, track: users });
  ids.seller = seller.id;
  const profile = await prisma.sellerProfile.create({
    data: {
      userId: seller.id, sellerName: "Seller", businessName: `Shop ${tag}`, mobileNumber: "9876543210", contactEmail: seller.email,
      onboarding: { create: { createdById: seller.id, status: "COMPLETED", completedAt: new Date() } },
    },
  });
  ids.profile = profile.id;
  as.seller = await loginAs(seller);
  as.anon = request(app);

  const order = await prisma.serviceOrder.create({ data: { sellerProfileId: profile.id, status: "AGREED" } });
  const makeItem = (service) => prisma.serviceOrderItem.create({
    data: {
      orderId: order.id, serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: service.name,
      marketplaces: { create: { marketplaceId: marketplace.id, skuCount: 300 } },
    },
    include: { marketplaces: true },
  });
  const item = await makeItem(await makeService("Launch"));
  const waiting = await makeItem(await makeService("Waiting")); // tasks not generated yet
  Object.assign(ids, { item: item.id, waiting: waiting.id, itemMarketplace: item.marketplaces[0].id });
  ids.delivery = (await prisma.serviceDelivery.create({
    data: { orderItemId: item.id, departmentId: ids.catalog, startDate: workday, generatedById: users[1] },
  })).id;
});

beforeEach(clearTasks);

// Matches on the tag, never on ids: Prisma ignores an undefined id and would delete every row
afterAll(async () => {
  const tagged = { endsWith: tag };
  const mine = { serviceName: tagged };
  await clearTasks();
  await prisma.serviceDelivery.deleteMany({ where: { orderItem: mine } });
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

describe("assigning", () => {
  it("goes from assigned to completed, with the work log and history", async () => {
    const id = await makeTask("Listing", { orderItemMarketplaceId: ids.itemMarketplace, instructions: "Use the sheet" });
    await assign(id, "asha");
    expect(await get("asha", id)).toMatchObject({
      status: "ASSIGNED", isMine: true, instructions: "Use the sheet", skuCount: 300, contact: { mobileNumber: "9876543210" }, assignments: null,
    });
    await act("asha", id, "accept");
    await act("asha", id, "start");
    await act("asha", id, "progress", { progress: 40, note: "Half the images" });
    await act("asha", id, "comments", { note: "Waiting for photos" });
    await act("manager", id, "comments", { note: "Asked the seller" });
    const { task } = await act("asha", id, "complete", { note: "All live" });
    expect(task).toMatchObject({ status: "COMPLETED", progress: 100, isOverdue: false });
    expect(task.completedAt).toBeTruthy();
    expect(task.activities.map((a) => [a.type, a.note]).reverse()).toEqual([
      ["STARTED", null], ["PROGRESS", "Half the images"], ["COMMENT", "Waiting for photos"], ["COMMENT", "Asked the seller"], ["COMPLETED", "All live"],
    ]);
    const saved = await row(id);
    expect(saved.assignments).toHaveLength(1);
    expect(saved.assignments[0]).toMatchObject({ status: "COMPLETED", activeKey: null });
    await assign(id, "ravi", { reason: "x" }, 409);
    await act("manager", id, "cancel", { reason: "x" }, 409);
  });

  it("rejects only before accepting and only with a reason, then goes to someone else as the same task", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    await act("asha", id, "reject", {}, 400);
    await act("asha", id, "reject", { reason: "   " }, 400);
    await act("asha", id, "reject", { reason: "On leave" });
    await send("asha", "get", `/tasks/${id}`, undefined, 404);
    expect(await row(id)).toMatchObject({ status: "REJECTED", assigneeId: null });

    expect((await assign(id, "asha", {}, 409)).message).toMatch(/rejected/);
    await assign(id, "ravi");
    await act("ravi", id, "accept");
    await act("ravi", id, "reject", { reason: "Changed my mind" }, 409);
    const { assignments } = await get("manager", id);
    expect(assignments.map((a) => [a.status, a.rejectReason])).toEqual([["ACCEPTED", null], ["REJECTED", "On leave"]]);
    expect(await prisma.task.count({ where: { deliveryId: ids.delivery } })).toBe(1);
  });

  it("reassigns unfinished work with a reason and keeps its progress", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    await act("asha", id, "accept");
    await act("asha", id, "start");
    await act("asha", id, "progress", { progress: 60 });
    await assign(id, "ravi", {}, 400);
    await assign(id, "asha", { reason: "x" }, 409);
    await assign(id, "ravi", { reason: "Asha is ill" });
    const saved = await row(id);
    expect(saved).toMatchObject({ status: "ASSIGNED", progress: 60, assigneeId: employee.ravi });
    expect(saved.assignments.map((a) => [a.status, a.reason, a.activeKey])).toEqual([["REASSIGNED", null, null], ["PENDING", "Asha is ill", id]]);
    await act("asha", id, "progress", { progress: 70 }, 404);
    await act("ravi", id, "accept");
  });

  it("only accepts an active employee of the same department", async () => {
    const id = await makeTask("Listing");
    for (const who of ["kamPerson", "gone"]) await assign(id, who, {}, 400);
    await assign(id, "kamPerson", {}, 400, "admin");
    const { employees } = await send("manager", "get", `/tasks/assignees?departmentId=${ids.catalog}`);
    expect(employees.map((e) => e.id)).toEqual(expect.arrayContaining([employee.asha, employee.ravi]));
    expect(employees.map((e) => e.id)).not.toContain(employee.gone);
    expect((await send("kamManager", "get", `/tasks/assignees?departmentId=${ids.catalog}`)).employees).toEqual([]);
  });

  it("assigns many at once, all or none", async () => {
    const tasks = [await makeTask("A"), await makeTask("B")];
    const other = await makeTask("KAM", { departmentId: ids.kam });
    const done = await makeTask("Done", { status: "COMPLETED" });
    await assign([...tasks, other], "asha", {}, 404);
    await assign([...tasks, other], "asha", {}, 400, "admin");
    await assign([...tasks, done], "asha", {}, 409);
    expect(await prisma.taskAssignment.count({ where: { taskId: { in: tasks } } })).toBe(0);
    await assign([...tasks, tasks[0]], "asha");
    expect(await prisma.taskAssignment.count({ where: { taskId: { in: tasks } } })).toBe(2);
    const { employees } = await send("manager", "get", `/tasks/assignees?departmentId=${ids.catalog}`);
    expect(employees.find((e) => e.id === employee.asha).openTasks).toBe(2);
  });

  it("keeps one current assignment when requests arrive together", async () => {
    const id = await makeTask("Listing");
    const answers = await Promise.all(["asha", "ravi", "asha", "ravi"].map((name) =>
      as.manager.post(`${api}/tasks/assign`).send({ taskIds: [id], employeeId: employee[name] })));
    expect(answers.filter((r) => r.status === 200)).toHaveLength(1);
    expect(answers.every((r) => [200, 400, 409].includes(r.status))).toBe(true);

    const holder = (await row(id)).assigneeId === employee.asha ? "asha" : "ravi";
    const both = await Promise.all([
      as[holder].post(`${api}/tasks/${id}/accept`).send(), as[holder].post(`${api}/tasks/${id}/reject`).send({ reason: "No" }),
    ]);
    expect(both.filter((r) => r.status === 200)).toHaveLength(1);
    const saved = await row(id);
    expect(saved.assignments).toHaveLength(1);
    expect(saved.assignments[0].status).toBe(saved.status);
  });
});

describe("working on a task", () => {
  it("follows the order accept, start, complete", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    for (const [action, body] of [["start"], ["progress", { progress: 5 }], ["complete"]]) await act("asha", id, action, body, 409);
    await act("asha", id, "accept");
    await act("asha", id, "accept", {}, 409);
    await act("asha", id, "complete", {}, 409);
    await act("asha", id, "start");
    for (const progress of [100, -1, 1.5, "20", undefined]) await act("asha", id, "progress", { progress }, 400);
    await act("asha", id, "comments", { note: " " }, 400);
    await act("asha", id, "complete");
  });

  it("belongs only to its assignee, even for managers and Admin", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    for (const who of ["ravi", "manager", "admin", "kamManager"]) {
      await act(who, id, "accept", {}, 404);
      await act(who, id, "reject", { reason: "x" }, 404);
    }
    await assign(await makeTask("Own"), "manager");
    expect((await list("manager", "&mine=true")).tasks).toHaveLength(1);
  });
});

describe("notifications", () => {
  it("tells the employee about a new task, then the department's managers and the seller when it is completed", async () => {
    const id = await makeTask("Listing", { orderItemMarketplaceId: ids.itemMarketplace });
    await assign(id, "asha");
    expect(await inbox(userId.asha)).toEqual([{
      type: "TASK_ASSIGNED", title: "New task assigned to you", path: "tasks/all-tasks",
      body: `"Listing ${tag}" for Shop ${tag} (Launch ${tag}, FK ${tag}).`,
    }]);

    await act("asha", id, "accept");
    await act("asha", id, "start");
    expect([...(await inbox(userId.manager)), ...(await inbox(ids.seller))]).toEqual([]);

    await act("asha", id, "complete", { note: "Internal note" });
    await act("asha", id, "complete", {}, 409);
    const title = `Task completed: Listing ${tag}`;
    expect(await inbox(userId.manager)).toEqual([{
      type: "TASK_COMPLETED", title, path: "tasks/all-tasks",
      body: `asha ${tag} finished it for Shop ${tag} (Launch ${tag}, FK ${tag}).`,
    }]);
    expect(await inbox(ids.seller)).toEqual([{
      type: "TASK_COMPLETED", title, path: null, body: `This work for your Launch ${tag}, FK ${tag} service is done.`,
    }]);
    for (const who of ["kamManager", "ravi", "admin"]) expect(await inbox(userId[who]), who).toEqual([]);
    expect(await inbox(userId.asha)).toHaveLength(1);
  });

  it("sends one message for many tasks, and none when assigning fails", async () => {
    const tasks = [await makeTask("A"), await makeTask("B")];
    const done = await makeTask("Done", { status: "COMPLETED" });
    await assign([...tasks, done], "asha", {}, 409);
    expect(await inbox(userId.asha)).toEqual([]);
    await assign(tasks, "asha");
    expect((await inbox(userId.asha)).map((n) => n.title)).toEqual(["2 tasks assigned to you"]);
    await assign(tasks[0], "ravi", { reason: "Asha is ill" });
    expect((await inbox(userId.ravi)).map((n) => n.type)).toEqual(["TASK_ASSIGNED"]);
  });

  it("doesn't tell managers about what they did themselves", async () => {
    const id = await makeTask("Own");
    await assign(id, "manager");
    for (const action of ["accept", "start", "complete"]) await act("manager", id, action);
    expect(await inbox(userId.manager)).toEqual([]);
    expect(await inbox(ids.seller)).toHaveLength(1);
describe("seller documents on a task", () => {
  const code = `Launch_${tag}`;
  const link = (who, id, status = 200, type = "PAN_CARD", query = "") =>
    send(who, "get", `/tasks/${id}/documents/${type}/link${query}`, undefined, status);
  const bank = (who, id, status = 200) => send(who, "get", `/tasks/${id}/bank-account`, undefined, status);

  beforeAll(async () => {
    env.dataEncryptionKey = "ab".repeat(32);
    SERVICES_NEEDING_DOCUMENTS.push(code);
    await prisma.sellerDocument.create({
      data: { sellerProfileId: ids.profile, type: "PAN_CARD", publicId: `pan-${tag}`, resourceType: "image", format: "pdf", fileName: "pan.pdf", bytes: 1 },
    });
    await prisma.sellerBankAccount.create({
      data: { sellerProfileId: ids.profile, holderName: "SK", accountNumberEncrypted: encrypt("123456789012"), accountLast4: "9012", ifsc: "HDFC0001234" },
    });
  });
  afterAll(async () => {
    if (SERVICES_NEEDING_DOCUMENTS.includes(code)) SERVICES_NEEDING_DOCUMENTS.splice(SERVICES_NEEDING_DOCUMENTS.indexOf(code), 1);
    const mine = { sellerProfile: { businessName: `Shop ${tag}` } };
    await prisma.sellerDocument.deleteMany({ where: mine });
    await prisma.sellerBankAccount.deleteMany({ where: mine });
  });

  it("opens for the assignee only from accepting until completing", async () => {
    const id = await makeTask("Register");
    await assign(id, "asha");
    expect((await get("asha", id)).documents).toMatchObject({ completed: 1, total: 5, canOpen: false });
    await link("asha", id, 409);
    await bank("asha", id, 409);

    await act("asha", id, "accept");
    expect((await get("asha", id)).documents.canOpen).toBe(true);
    expect((await link("asha", id)).data.url).toBe(`https://files.test/pan-${tag}`);
    expect((await link("asha", id, 200, "PAN_CARD", "?download=true")).data.url).toBe(`https://files.test/pan-${tag}?download`);
    expect((await bank("asha", id)).data).toEqual({ holderName: "SK", accountNumber: "123456789012", ifsc: "HDFC0001234" });
    await link("asha", id, 404, "GST_CERTIFICATE"); // not uploaded yet
    await link("asha", id, 400, "SELFIE");

    await act("asha", id, "start");
    await link("asha", id);
    await act("asha", id, "complete");
    expect((await get("asha", id)).documents.canOpen).toBe(false);
    await link("asha", id, 409);
    await bank("asha", id, 409);
  });

  it("stays closed to everyone else, and to the previous employee after reassigning", async () => {
    const id = await makeTask("Register");
    await assign(id, "asha");
    await act("asha", id, "accept");
    for (const [who, status] of [["ravi", 404], ["manager", 404], ["admin", 404], ["kamManager", 404], ["seller", 403], ["anon", 401]]) {
      await link(who, id, status);
      await bank(who, id, status);
    }
    const seen = await get("manager", id);
    expect(seen.documents).toMatchObject({ completed: 1, canOpen: false });
    expect(JSON.stringify(seen)).not.toMatch(new RegExp(`pan-${tag}|9012|HDFC`));

    await assign(id, "ravi", { reason: "Asha is ill" });
    await link("asha", id, 404);
    await link("ravi", id, 409);
  });

  it("records every view with the task, without the account number", async () => {
    const id = await makeTask("Register");
    await assign(id, "asha");
    await act("asha", id, "accept");
    await link("asha", id);
    await link("asha", id, 200, "PAN_CARD", "?download=true");
    await bank("asha", id);
    const logs = await prisma.auditLog.findMany({
      where: { actorId: { in: users }, after: { path: ["taskId"], equals: id } }, orderBy: { createdAt: "asc" },
    });
    expect(logs.map((log) => log.action)).toEqual(["SELLER_DOCUMENT_VIEWED", "SELLER_DOCUMENT_DOWNLOADED", "SELLER_BANK_ACCOUNT_VIEWED"]);
    expect(JSON.stringify(logs)).not.toContain("123456789012");
  });

  it("is not offered on tasks of other services", async () => {
    SERVICES_NEEDING_DOCUMENTS.splice(SERVICES_NEEDING_DOCUMENTS.indexOf(code), 1);
    try {
      const id = await makeTask("Listing");
      await assign(id, "asha");
      await act("asha", id, "accept");
      expect((await get("asha", id)).documents).toBeNull();
      await link("asha", id, 404);
      await bank("asha", id, 404);
    } finally {
      SERVICES_NEEDING_DOCUMENTS.push(code);
    }
  });
});

describe("product files on a listing task", () => {
  const code = `Launch_${tag}`;
  const url = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn";
  const submission = {};
  const link = (who, id, status = 200, file = submission.file) =>
    send(who, "get", `/tasks/${id}/products/${file}/link`, undefined, status);

  beforeAll(async () => {
    SERVICES_NEEDING_PRODUCTS.push(code);
    const make = async (data) =>
      (await prisma.productSubmission.create({ data: { sellerProfileId: ids.profile, ...data } })).id;
    submission.file = await make({ type: "FILE", publicId: `prod-${tag}.csv`, fileName: "products.csv", bytes: 10 });
    submission.drive = await make({ type: "DRIVE_LINK", url });
    submission.removed = await make({ type: "FILE", publicId: `old-${tag}.csv`, fileName: "old.csv", bytes: 1, removedAt: new Date() });
  });
  afterAll(async () => {
    SERVICES_NEEDING_PRODUCTS.splice(SERVICES_NEEDING_PRODUCTS.indexOf(code), 1);
    await prisma.productSubmission.deleteMany({ where: { sellerProfile: { businessName: `Shop ${tag}` } } });
  });

  it("opens for the assignee only while they are working, and records it", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    const before = (await get("asha", id)).products;
    expect(before.canOpen).toBe(false);
    expect(before.items.map((i) => [i.type, i.fileName, i.url])).toEqual([["DRIVE_LINK", null, null], ["FILE", "products.csv", null]]);
    await link("asha", id, 409);

    await act("asha", id, "accept");
    expect((await get("asha", id)).products.items[0].url).toBe(url);
    expect((await link("asha", id)).data.url).toBe(`https://files.test/prod-${tag}.csv?download`);
    await link("asha", id, 404, submission.removed);
    await link("asha", id, 404, submission.drive);
    expect(await prisma.auditLog.count({ where: { action: "PRODUCT_FILE_DOWNLOADED", after: { path: ["taskId"], equals: id } } })).toBe(1);

    for (const [who, status] of [["ravi", 404], ["manager", 404], ["admin", 404], ["seller", 403], ["anon", 401]]) await link(who, id, status);
    const seen = JSON.stringify((await get("manager", id)).products);
    expect(seen).toContain("products.csv");
    expect(seen).not.toMatch(/drive\.google|prod-/);
    expect((await get("asha", id)).documents).toBeNull(); // a listing task gives no access to ID proofs
    await send("asha", "get", `/tasks/${id}/bank-account`, undefined, 404);

    await act("asha", id, "start");
    await act("asha", id, "complete");
    await link("asha", id, 409);
  });
});

describe("cancelling", () => {
  it("needs a reason, ends the assignment and keeps the task", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    await act("manager", id, "cancel", {}, 400);
    await act("asha", id, "cancel", { reason: "x" }, 403);
    await act("kamManager", id, "cancel", { reason: "x" }, 404);
    const { task } = await act("manager", id, "cancel", { reason: "Seller changed plans" });
    expect(task.activities[0]).toMatchObject({ type: "CANCELLED", note: "Seller changed plans" });
    expect(await row(id)).toMatchObject({ status: "CANCELLED", assigneeId: null, assignments: [{ status: "CANCELLED", activeKey: null }] });
    await assign(id, "ravi", {}, 409);
  });
});

describe("lists and access", () => {
  it("shows each person only their tasks, sorted by deadline, with counts", async () => {
    const late = await makeTask("Late", { dueDate: addDays(today, -2) });
    const low = await makeTask("Low", { priority: "LOW" });
    const high = await makeTask("High", { priority: "HIGH" });
    await makeTask("Late but done", { dueDate: addDays(today, -9), status: "COMPLETED" });
    const kam = await makeTask("KAM", { departmentId: ids.kam });
    await assign(low, "asha");

    const all = await list("manager");
    expect(all.tasks.slice(1).map((t) => t.id)).toEqual([late, high, low]);
    expect(all.counts).toEqual({ UNASSIGNED: 2, ASSIGNED: 1, COMPLETED: 1, OVERDUE: 1 });
    expect((await list("manager", "&view=OVERDUE")).tasks.map((t) => t.id)).toEqual([late]);
    expect((await list("asha")).tasks.map((t) => t.id)).toEqual([low]);
    expect((await list("ravi")).tasks).toEqual([]);
    expect((await list("kamManager")).tasks.map((t) => t.id)).toEqual([kam]);
    expect((await list("admin")).tasks).toHaveLength(5);
    await send("kamManager", "get", `/tasks/${low}`, undefined, 404);
    await send("ravi", "get", `/tasks/${low}`, undefined, 404);
    await act("ravi", low, "comments", { note: "x" }, 404);
  });

  it("is closed to sellers, visitors and employees who try to assign", async () => {
    const id = await makeTask("Listing");
    await send("seller", "get", "/tasks", undefined, 403);
    await send("seller", "get", `/tasks/${id}`, undefined, 403);
    await send("anon", "get", "/tasks", undefined, 401);
    await assign(id, "asha", {}, 403, "asha");
    await assign(id, "asha", {}, 404, "kamManager");
    await send("asha", "get", `/tasks/assignees?departmentId=${ids.catalog}`, undefined, 403);
  });
});

describe("adding a task by hand", () => {
  const add = (body, status = 201, who = "manager", item = ids.item) =>
    send(who, "post", `/purchased-services/${item}/tasks`, { title: `Extra ${tag}`, priority: "LOW", dueDate: text(workday), ...body }, status);

  it("creates an unassigned task that works like the others", async () => {
    const { task } = await add({ marketplaceId: ids.itemMarketplace, instructions: "Call first" });
    expect(await get("manager", task.id)).toMatchObject({
      status: "UNASSIGNED", marketplace: `FK ${tag}`, instructions: "Call first", addedBy: `manager ${tag}`, department: { id: ids.catalog },
    });
    await assign(task.id, "asha");
    await act("asha", task.id, "accept");
  });

  it("refuses wrong input and people without access", async () => {
    await add({ title: "" }, 400);
    await add({ dueDate: text(addDays(today, -1)) }, 400);
    await add({ dueDate: "2027-02-31" }, 400);
    await add({ marketplaceId: "other" }, 400);
    await add({ departmentId: ids.kam }, 400);
    await add({}, 404, "kamManager");
    await add({}, 403, "asha");
    await add({}, 403, "seller");
  });

  it("needs generated tasks and an active seller", async () => {
    expect((await add({}, 409, "manager", ids.waiting)).message).toMatch(/Generate/);
    await prisma.user.update({ where: { id: ids.seller }, data: { accountStatus: "SUSPENDED" } });
    await add({}, 409);
    await prisma.user.update({ where: { id: ids.seller }, data: { accountStatus: "ACTIVE" } });
  });
});

describe("moving an employee to another department", () => {
  it("waits until their unfinished tasks are with someone else", async () => {
    const id = await makeTask("Listing");
    await assign(id, "asha");
    const move = (status) => send("admin", "patch", `/teams/employees/${employee.asha}`, { departmentId: ids.kam }, status);
    expect((await move(409)).message).toMatch(/1 unfinished/);
    const added = await as.admin.post(`${api}/teams/departments`).send({ name: `New ${tag}`, employeeIds: [employee.asha] });
    expect(added.status, JSON.stringify(added.body)).toBe(409);
    expect((await prisma.employee.findUnique({ where: { id: employee.asha } })).departmentId).toBe(ids.catalog);

    await assign(id, "ravi", { reason: "Asha moves" });
    await move(200);
    await prisma.employee.update({ where: { id: employee.asha }, data: { departmentId: ids.catalog } });
  });
});
