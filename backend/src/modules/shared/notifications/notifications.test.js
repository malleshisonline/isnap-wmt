// The shared notification API, and everything the leads module sends through it.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { runFollowUpReminders } from "../../admin/leads/lead.notifications.js";
import { notify } from "./notifications.service.js";

const tag = `nt${Date.now()}`;
const users = [];
const u = {};
const agents = {};
const roles = [];
let departments;
let count = 0;

const sent = (who, where = {}) =>
  prisma.notification.findMany({ where: { userId: u[who].id, ...where }, orderBy: { createdAt: "asc" } });
const makeLead = (owner, extra = {}) => {
  count += 1;
  return prisma.lead.create({
    data: {
      customerName: `Lead${count} ${tag}`, phone: "+919876543210", email: `l${count}.${tag}@lead.local`,
      createdById: u.admin.id, assignedToId: owner ? u[owner].employee.id : null, ...extra,
    },
  });
};

beforeAll(async () => {
  const [sales, tech] = [
    await prisma.department.create({ data: { name: `Sales ${tag}` } }),
    await prisma.department.create({ data: { name: `Tech ${tag}` } }),
  ];
  departments = [sales.id, tech.id];
  // Own role: the default Employee role may have been edited in this database
  const permissions = await prisma.permission.findMany({ where: { key: { in: ["leads.view", "leads.edit"] } } });
  const role = await prisma.appRole.create({
    data: { name: `Notify ${tag}`, accountType: "EMPLOYEE", permissions: { create: permissions.map((p) => ({ permissionId: p.id, scope: "OWN" })) } },
  });
  roles.push(role.id);
  const staff = { tag, track: users, departmentId: sales.id };
  u.admin = await makeUser({ name: "Admin", role: "ADMIN", tag, track: users });
  u.member = await makeUser({ ...staff, name: "Member", role: "EMPLOYEE", appRoleId: role.id });
  u.other = await makeUser({ ...staff, name: "Other", role: "EMPLOYEE" });
  u.manager = await makeUser({ ...staff, name: "Manager", role: "MANAGER" });
  u.techManager = await makeUser({ ...staff, name: "TechManager", role: "MANAGER", departmentId: tech.id });
  for (const who of ["admin", "member", "other"]) agents[who] = await loginAs(u[who]);
});

beforeEach(() => prisma.notification.deleteMany({ where: { userId: { in: users } } }));

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.lead.deleteMany({ where: { customerName: { contains: tag } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } }); // removes their notifications too
  await prisma.appRole.deleteMany({ where: { id: { in: roles } } });
  await prisma.department.deleteMany({ where: { id: { in: departments } } });
  await prisma.$disconnect();
});

describe("notification API", () => {
  const add = (who, title, extra = {}) => notify({ userId: u[who].id, type: "TEST", title, ...extra });

  it("shows a user only their own, newest first, with the unread count", async () => {
    await add("member", "first");
    await add("member", "second");
    await add("other", "not yours");
    const { items, unreadCount } = (await agents.member.get(`${api}/notifications/latest`)).body.data;
    expect(items.map((item) => item.title)).toEqual(["second", "first"]);
    expect(unreadCount).toBe(2);
    expect(items[0]).not.toHaveProperty("userId");
    expect(items[0]).not.toHaveProperty("dedupeKey");
  });

  it("marks one or all as read, never someone else's, and filters unread", async () => {
    await add("member", "a");
    await add("member", "b");
    const [first] = await sent("member");
    expect((await agents.other.post(`${api}/notifications/${first.id}/read`)).status).toBe(404);
    for (let i = 0; i < 2; i += 1) expect((await agents.member.post(`${api}/notifications/${first.id}/read`)).status).toBe(204);
    const unread = (await agents.member.get(`${api}/notifications?unread=true&pageSize=1`)).body;
    expect(unread).toMatchObject({ total: 1, unreadCount: 1, page: 1, pageSize: 1, data: [{ title: "b" }] });
    await agents.member.post(`${api}/notifications/read-all`);
    expect((await agents.member.get(`${api}/notifications`)).body).toMatchObject({ total: 2, unreadCount: 0 });
  });

  it("saves a repeated dedupeKey once", async () => {
    const key = { dedupeKey: `test:${tag}` };
    await Promise.all([add("member", "x", key), add("member", "x", key)]);
    expect(await sent("member")).toHaveLength(1);
  });

  it("does not keep an idle user logged in", async () => {
    const session = { where: { sess: { path: ["userId"], equals: u.other.id } } };
    // Pretend the last activity was 10 minutes ago
    await prisma.$executeRaw`UPDATE user_sessions SET expire = expire - interval '10 minutes' WHERE sess->>'userId' = ${u.other.id}`;
    const { expire: old } = await prisma.userSession.findFirst(session);
    const bell = await agents.other.get(`${api}/notifications/latest`);
    expect(bell.status).toBe(200);
    expect(bell.headers["set-cookie"]).toBeUndefined();
    expect((await prisma.userSession.findFirst(session)).expire).toEqual(old);
    await agents.other.get(`${api}/notifications`); // a real page does extend it
    expect((await prisma.userSession.findFirst(session)).expire.getTime()).toBeGreaterThan(old.getTime());
  });
});

describe("lead notifications", () => {
  it("tell the team member about assigned leads, one message per assignment", async () => {
    const leads = [await makeLead(null), await makeLead(null), await makeLead("member")];
    const assign = (ids) => agents.admin.post(`${api}/leads/assign`).send({ leadIds: ids, assignedToId: u.member.employee.id });
    await assign(leads.map((lead) => lead.id));
    await assign([leads[0].id]); // already theirs: nothing new
    expect(await sent("member")).toMatchObject([{ type: "LEAD_ASSIGNED", title: "2 leads assigned to you", path: "leads" }]);

    const single = await makeLead("member");
    await agents.admin.patch(`${api}/leads/${single.id}`).send({ assignedToId: u.other.employee.id });
    expect(await sent("other")).toMatchObject([{ title: "New lead assigned to you", body: expect.stringContaining(single.customerName) }]);

    const res = await agents.admin.post(`${api}/leads`).send({
      customerName: `New ${tag}`, phone: "+919876543210", email: `new.${tag}@lead.local`, assignedToId: u.other.employee.id,
    });
    expect(res.status).toBe(201);
    expect(await sent("other")).toHaveLength(2);
  });

  it("tell the Sales manager when a lead is Won, once, and nobody else", async () => {
    const lead = await makeLead("member");
    const won = (extra) => agents.member.patch(`${api}/leads/${lead.id}`).send({ status: "WON", ...extra });
    expect((await won()).status).toBe(400); // refused: no follow-up yet
    expect(await sent("manager")).toHaveLength(0);
    expect((await won({ followUp: { mode: "CALL", outcome: "INTERESTED", notes: "Agreed" } })).status).toBe(200);
    await won();
    expect(await sent("manager")).toMatchObject([{ type: "LEAD_WON", title: `Lead won: ${lead.customerName}`, path: "leads/won" }]);
    for (const who of ["techManager", "member", "other"]) expect(await sent(who)).toHaveLength(0);
  });
});

describe("follow-up reminders", () => {
  const at = (text) => new Date(`2027-01-05T${text}:00+05:30`);
  const run = (time) => runFollowUpReminders(at(time), { customerName: { contains: tag } }); // never real leads
  const types = async (who) => (await sent(who)).map((item) => item.type);

  beforeEach(() => prisma.lead.deleteMany({ where: { customerName: { contains: tag } } }));

  it("come an hour before and once after a missed one, even when the job repeats", async () => {
    const lead = await makeLead("member", { followUpAt: at("08:00") });
    await run("06:55");
    expect(await types("member")).toEqual([]);
    await Promise.all([run("07:00"), run("07:00")]);
    await run("07:30");
    await run("08:30"); // still time to log the call
    expect(await types("member")).toEqual(["FOLLOW_UP_SOON"]);
    await run("08:59");
    expect(await types("member")).toEqual(["FOLLOW_UP_SOON"]);
    await prisma.lead.update({ where: { id: lead.id }, data: { followUpAt: at("06:00") } });
    await run("07:00");
    await run("08:00");
    expect(await types("member")).toEqual(["FOLLOW_UP_SOON", "FOLLOW_UP_MISSED"]);
  });

  it("start again for a new date or a new owner, and stop for closed leads", async () => {
    const lead = await makeLead("member", { followUpAt: at("07:30") });
    await run("07:00");
    await prisma.lead.update({ where: { id: lead.id }, data: { followUpAt: at("08:30") } });
    await run("08:00");
    expect(await types("member")).toHaveLength(2);
    await prisma.lead.update({ where: { id: lead.id }, data: { assignedToId: u.other.employee.id } });
    await run("08:00");
    expect(await types("other")).toEqual(["FOLLOW_UP_SOON"]);
    await prisma.lead.update({ where: { id: lead.id }, data: { status: "WON", followUpAt: at("08:40") } });
    await run("08:10");
    expect(await types("other")).toHaveLength(1);
  });

  it("list the day's follow-ups at 9:00, once", async () => {
    await makeLead("member", { followUpAt: at("15:00") });
    await makeLead("member", { followUpAt: at("23:59") });
    await makeLead("member", { followUpAt: new Date("2027-01-01T10:00:00+05:30") });
    await makeLead("member", { followUpAt: new Date("2027-01-06T00:00:00+05:30") }); // tomorrow
    await makeLead("other", { followUpAt: new Date("2027-01-01T10:00:00+05:30") });
    await run("08:59");
    expect(await types("member")).toEqual([]);
    await run("09:00");
    await run("10:00");
    expect(await sent("member")).toMatchObject([{ title: "2 follow-ups planned for today", body: "You also have 1 overdue follow-up." }]);
    expect(await sent("other")).toMatchObject([{ title: "1 overdue follow-up" }]);
  });
});
