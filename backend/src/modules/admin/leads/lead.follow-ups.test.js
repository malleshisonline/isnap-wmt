// Lead assignment, follow-up history and the rules for marking a lead Won.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../../config/db.js";
import { DEFAULT_GRANTS } from "../../../core/permissions.catalog.js";
import { invalidateAccessCache } from "../../../core/permissions.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";

const tag = `lf${Date.now()}`;
const users = [];
const departments = [];
const roles = [];
const u = {};
const agents = {};
let count = 0;

const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString();
const call = (outcome, extra = {}) => ({ mode: "CALL", outcome, notes: "Spoke to the owner", ...extra });
const post = (who, path, body) => agents[who].post(`${api}/leads${path}`).send(body);
const patch = (who, id, body) => agents[who].patch(`${api}/leads/${id}`).send(body);
const get = (who, path) => agents[who].get(`${api}/leads${path}`);

const summary = async (who) => (await get(who, "/summary")).body.data;

const makeLead = (owner, extra = {}) => {
  count += 1;
  return prisma.lead.create({
    data: {
      customerName: `Lead${count} ${tag}`,
      phone: "+919876543210",
      email: `lead${count}.${tag}@lead.local`,
      createdById: u.admin.id,
      assignedToId: owner ? u[owner].employee.id : null,
      ...extra,
    },
  });
};

const createRole = async (accountType) => {
  const grants = DEFAULT_GRANTS[accountType];
  const permissions = await prisma.permission.findMany({ where: { key: { in: Object.keys(grants) } } });
  const role = await prisma.appRole.create({
    data: {
      name: `Follow-up ${accountType} ${tag}`,
      accountType,
      permissions: { create: permissions.map((p) => ({ permissionId: p.id, scope: grants[p.key] })) },
    },
  });
  roles.push(role.id);
  return role.id;
};

beforeAll(async () => {
  const sales = await prisma.department.create({ data: { name: `Sales ${tag}` } });
  const tech = await prisma.department.create({ data: { name: `Tech ${tag}` } });
  departments.push(sales.id, tech.id);
  const managerRole = await createRole("MANAGER");
  const employeeRole = await createRole("EMPLOYEE");
  invalidateAccessCache();

  const staff = { tag, track: users, departmentId: sales.id };
  u.admin = await makeUser({ name: "Admin", role: "ADMIN", tag, track: users });
  u.manager = await makeUser({ ...staff, name: "Manager", role: "MANAGER", appRoleId: managerRole });
  u.member = await makeUser({ ...staff, name: "Member", role: "EMPLOYEE", appRoleId: employeeRole });
  u.other = await makeUser({ ...staff, name: "Other", role: "EMPLOYEE", appRoleId: employeeRole });
  u.suspended = await makeUser({ ...staff, name: "Suspended", role: "EMPLOYEE", appRoleId: employeeRole });
  await prisma.user.update({ where: { id: u.suspended.id }, data: { accountStatus: "SUSPENDED" } });
  u.solo = await makeUser({ ...staff, name: "Solo", role: "EMPLOYEE", appRoleId: employeeRole });
  u.tech = await makeUser({ ...staff, name: "Tech", role: "EMPLOYEE", appRoleId: employeeRole, departmentId: tech.id });

  for (const who of ["admin", "manager", "member", "other", "solo"]) agents[who] = await loginAs(u[who]);
});

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { email: { endsWith: `${tag}@seller.local` } } });
  await prisma.lead.deleteMany({ where: { customerName: { contains: tag } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.appRole.deleteMany({ where: { id: { in: roles } } });
  await prisma.department.deleteMany({ where: { id: { in: departments } } });
  invalidateAccessCache();
  await prisma.$disconnect();
});

describe("assigning leads", () => {
  it("offers a manager only active employees of their Sales department", async () => {
    const res = await get("manager", "/assignees");
    expect(res.body.data.map((a) => a.id).sort()).toEqual(
      [u.member, u.other, u.solo].map((x) => x.employee.id).sort(),
    );
  });

  it("moves several leads to a team member, who can then see them, and audits each change", async () => {
    const leads = [await makeLead("manager"), await makeLead("manager")];
    const ids = leads.map((l) => l.id);
    expect((await get("member", `/${ids[0]}`)).status).toBe(404);

    const res = await post("manager", "/assign", { leadIds: ids, assignedToId: u.member.employee.id });
    expect(res.status).toBe(200);
    expect(res.body.data.assignedCount).toBe(2);
    expect((await get("member", `/${ids[0]}`)).status).toBe(200);

    const audit = await prisma.auditLog.findMany({ where: { entity: "Lead", entityId: { in: ids } } });
    expect(audit).toHaveLength(2);
    expect(audit[0]).toMatchObject({
      actorId: u.manager.id,
      action: "LEAD_ASSIGNED",
      before: { assignedToId: u.manager.employee.id },
      after: { assignedToId: u.member.employee.id },
    });

    // Assigning to the same person again changes and audits nothing.
    const again = await post("manager", "/assign", { leadIds: ids, assignedToId: u.member.employee.id });
    expect(again.body.data.assignedCount).toBe(0);
    expect(await prisma.auditLog.count({ where: { entityId: { in: ids } } })).toBe(2);
  });

  it("rejects suspended staff and staff of another department", async () => {
    const lead = await makeLead("manager");
    for (const who of ["suspended", "tech"]) {
      const res = await post("manager", "/assign", { leadIds: [lead.id], assignedToId: u[who].employee.id });
      expect(res.status).toBe(400);
    }
  });

  it("offers and accepts only Sales employees, even with ALL scope", async () => {
    const offered = (await get("admin", "/assignees")).body.data.map((a) => a.id);
    expect(offered).toContain(u.member.employee.id);
    const lead = await makeLead(null);
    for (const who of ["tech", "manager"]) {
      expect(offered).not.toContain(u[who].employee.id);
      const res = await post("admin", "/assign", { leadIds: [lead.id], assignedToId: u[who].employee.id });
      expect(res.status).toBe(400);
    }
    await prisma.lead.delete({ where: { id: lead.id } });
  });

  it("assigns nothing when one of the leads is out of scope", async () => {
    const mine = await makeLead("manager");
    const theirs = await makeLead("tech");
    const res = await post("manager", "/assign", {
      leadIds: [mine.id, theirs.id],
      assignedToId: u.member.employee.id,
    });
    expect(res.status).toBe(404);
    const after = await prisma.lead.findUnique({ where: { id: mine.id } });
    expect(after.assignedToId).toBe(u.manager.employee.id);
  });

  it("lets Admin find and assign unassigned leads, but not leads that became sellers", async () => {
    const lead = await makeLead(null);
    const list = await get("admin", `?assignedToId=UNASSIGNED&search=${tag}`);
    expect(list.body.items.map((l) => l.id)).toEqual([lead.id]);
    const assign = () => post("admin", "/assign", { leadIds: [lead.id], assignedToId: u.member.employee.id });
    expect((await assign()).status).toBe(200);

    await prisma.user.create({
      data: {
        name: "Seller",
        email: `seller.${tag}@seller.local`,
        role: "SELLER",
        sellerProfile: {
          create: {
            sellerName: "Seller",
            mobileNumber: "9876543210",
            contactEmail: `seller.${tag}@seller.local`,
            leadId: lead.id,
          },
        },
      },
    });
    expect((await assign()).status).toBe(409);
  });
});

describe("follow-up history", () => {
  it("adds a row for every contact and copies the latest result to the lead", async () => {
    const lead = await makeLead("member");
    const next = tomorrow();
    const first = await post("member", `/${lead.id}/follow-ups`, call("FOLLOW_UP_REQUIRED", { nextFollowUpAt: next }));
    expect(first.status).toBe(201);
    expect(first.body.data.lead).toMatchObject({
      status: "CONTACTED",
      contactOutcome: "FOLLOW_UP_REQUIRED",
      followUpAt: next,
    });

    const second = await post("member", `/${lead.id}/follow-ups`, { ...call("INTERESTED"), mode: "EMAIL" });
    expect(second.body.data.lead).toMatchObject({ contactOutcome: "INTERESTED", followUpAt: null, _count: { followUps: 2 } });

    // The manager sees the whole history; a colleague who doesn't own the lead sees nothing.
    const history = await get("manager", `/${lead.id}/follow-ups`);
    expect(history.body.data.map((f) => f.mode)).toEqual(["EMAIL", "CALL"]);
    expect(history.body.data[1].nextFollowUpAt).toBe(next);
    expect(history.body.data[0].createdBy.id).toBe(u.member.id);
    expect((await get("other", `/${lead.id}/follow-ups`)).status).toBe(404);
    expect((await post("other", `/${lead.id}/follow-ups`, call("INTERESTED"))).status).toBe(404);
  });

  it("needs notes, and a future date when another follow-up is required", async () => {
    const lead = await makeLead("member");
    const bad = [
      call("INTERESTED", { notes: " " }),
      call("FOLLOW_UP_REQUIRED"),
      call("FOLLOW_UP_REQUIRED", { nextFollowUpAt: "2020-01-01T00:00:00Z" }),
    ];
    for (const body of bad) expect((await post("member", `/${lead.id}/follow-ups`, body)).status).toBe(400);
    expect(await prisma.leadFollowUp.count({ where: { leadId: lead.id } })).toBe(0);
  });

  it("doesn't let an edit replace the outcome or the next date", async () => {
    const lead = await makeLead("member");
    expect((await patch("member", lead.id, { status: "CONTACTED", contactOutcome: "INTERESTED" })).status).toBe(400);
    // Planning the first contact of a new lead is still fine.
    expect((await patch("member", lead.id, { followUpAt: tomorrow() })).status).toBe(200);
    await post("member", `/${lead.id}/follow-ups`, call("INTERESTED"));
    expect((await patch("member", lead.id, { followUpAt: tomorrow() })).status).toBe(400);
    expect((await patch("member", lead.id, { contactOutcome: "NOT_INTERESTED" })).status).toBe(400);
  });
});

describe("saving from the lead form", () => {
  it("logs the contact, closes the lead and reassigns it in one save", async () => {
    const lead = await makeLead("manager");
    const res = await patch("manager", lead.id, {
      status: "WON",
      followUp: call("INTERESTED"),
      assignedToId: u.member.employee.id,
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: "WON",
      contactOutcome: "INTERESTED",
      assignedToId: u.member.employee.id,
      _count: { followUps: 1 },
    });
    expect(await prisma.auditLog.count({ where: { entityId: lead.id, action: "LEAD_ASSIGNED" } })).toBe(1);
  });

  it("saves nothing when one part is refused", async () => {
    const lead = await makeLead("manager");
    const res = await patch("manager", lead.id, {
      status: "CONTACTED",
      followUp: call("INTERESTED"),
      assignedToId: u.suspended.employee.id,
    });
    expect(res.status).toBe(400);
    const after = await prisma.lead.findUnique({ where: { id: lead.id }, include: { followUps: true } });
    expect(after).toMatchObject({ status: "NEW", contactOutcome: null, followUps: [] });
  });

  it("lets only users with leads.assign choose the owner of a new or existing lead", async () => {
    const body = (n) => ({
      customerName: `Form${n} ${tag}`,
      phone: "+919876543210",
      email: `form${n}.${tag}@lead.local`,
      assignedToId: u.other.employee.id,
    });
    const created = await post("manager", "", body(1));
    expect(created.status).toBe(201);
    expect(created.body.data.assignedToId).toBe(u.other.employee.id);
    expect((await post("member", "", body(2))).status).toBe(403);

    const mine = await makeLead("member");
    expect((await patch("member", mine.id, { assignedToId: u.other.employee.id })).status).toBe(403);
  });
});

describe("leads dashboard summary", () => {
  it("counts only the user's own leads, each under its current status", async () => {
    const old = new Date(Date.now() - 30 * 86_400_000);
    const overdue = await makeLead("solo", { createdAt: old, followUpAt: new Date(Date.now() - 86_400_000) });
    const planned = await makeLead("solo");
    const won = await makeLead("solo");
    await makeLead("solo", { status: "LOST", contactOutcome: "NOT_INTERESTED", createdAt: old }); // closed before dates were kept

    await post("solo", `/${planned.id}/follow-ups`, call("FOLLOW_UP_REQUIRED", { nextFollowUpAt: tomorrow(), nextMode: "MEETING" }));
    await post("solo", `/${won.id}/follow-ups`, call("INTERESTED"));
    await post("solo", `/${won.id}/follow-ups`, call("INTERESTED")); // same day: still one contacted lead
    await patch("solo", won.id, { status: "WON" });

    const data = await summary("solo");
    expect(data.counts).toEqual({ TOTAL: 4, NEW: 1, CONTACTED: 1, WON: 1, LOST: 1 });
    expect(data.trends).toEqual({
      TOTAL: [0, 0, 0, 0, 0, 0, 2],
      CONTACTED: [0, 0, 0, 0, 0, 0, 2],
      WON: [0, 0, 0, 0, 0, 0, 1],
      LOST: [0, 0, 0, 0, 0, 0, 0],
    });
    expect(data.recent.slice(0, 2).map((l) => l.id)).toEqual([won.id, planned.id]);
    expect(data.recent).toHaveLength(4);
    expect(data.upcoming.map((l) => [l.id, l.followUpMode])).toEqual([[overdue.id, null], [planned.id, "MEETING"]]);
    expect(data.overdueCount).toBe(1);
  });
});

describe("closing a lead", () => {
  it("can't go straight from New to Won", async () => {
    const lead = await makeLead("member");
    const res = await patch("member", lead.id, { status: "WON", contactOutcome: "INTERESTED" });
    expect(res.status).toBe(400);
  });

  it("needs a logged follow-up even when an older lead is already Interested", async () => {
    const lead = await makeLead("member", { status: "CONTACTED", contactOutcome: "INTERESTED" });
    const before = await patch("member", lead.id, { status: "WON" });
    expect(before.status).toBe(400);
    expect(before.body.message).toMatch(/at least one follow-up/);

    await post("member", `/${lead.id}/follow-ups`, call("INTERESTED"));
    expect((await patch("member", lead.id, { status: "WON" })).status).toBe(200);
    // Won is final for follow-ups.
    expect((await post("member", `/${lead.id}/follow-ups`, call("NOT_INTERESTED"))).status).toBe(409);
  });

  it("marks a not-interested lead Lost with a reason, and a new contact re-opens it", async () => {
    const lead = await makeLead("member");
    await post("member", `/${lead.id}/follow-ups`, call("NOT_INTERESTED"));
    expect((await patch("member", lead.id, { status: "WON" })).status).toBe(400);
    expect((await patch("member", lead.id, { status: "LOST" })).status).toBe(400);
    expect((await patch("member", lead.id, { status: "LOST", lostReason: "Too costly" })).status).toBe(200);

    const reopened = await post("member", `/${lead.id}/follow-ups`, call("INTERESTED"));
    expect(reopened.body.data.lead).toMatchObject({ status: "CONTACTED", contactOutcome: "INTERESTED", lostReason: null });
  });
});
