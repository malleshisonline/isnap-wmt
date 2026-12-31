import { prisma } from "../../../config/db.js";
import { ApiError } from "../../../utils/ApiError.js"; // or your own error class
import { SALES_DEPARTMENT } from "../../../config/salesDepartment.js";
import { scopeFor } from "../../../core/scope.js";
import { writeAudit } from "../../../core/audit.js";
import { notifyAssigned, notifyWon } from "./lead.notifications.js";
import { createLeadSchema } from "./lead.validation.js";

// A lead has no department of its own: it belongs to whoever it is assigned to.
// OWN = leads assigned to the user (assignedToId is an Employee id),
// DEPARTMENT = leads assigned to anyone in the user's department.
// Unassigned leads (e.g. fresh imports) are seen only with ALL scope, so Admin can assign them.
export const leadScope = ({ user, scope }) =>
  scopeFor(user, scope, {
    ownerField: "assignedToId",
    departmentField: "assignedTo.departmentId",
  });

const hasFullScope = ({ user, scope }) => user.role === "ADMIN" || scope === "ALL";

// A lead a non-admin adds is assigned to them; otherwise it would be unassigned
// and drop out of their own list the moment they saved it.
const withCreatorAssignment = (data, access) =>
  hasFullScope(access) || !access.user.employeeId
    ? data
    : { ...data, assignedToId: access.user.employeeId };

// Out-of-scope leads return 404 so their existence doesn't leak.
async function findLeadInScope(id, access, include) {
  const lead = await prisma.lead.findFirst({
    where: { id, ...leadScope(access) },
    ...(include && { include }),
  });
  if (!lead) throw new ApiError(404, "Lead not found");
  return lead;
}

export const leadInclude = {
  department: { select: { id: true, name: true } },
  createdBy: { select: { id: true } },
  assignedTo: {
    select: {
      id: true,
      user: { select: { name: true } },
      department: { select: { id: true, name: true } },
    },
  },
  _count: { select: { followUps: true } },
};

// Cross-field rules need the merged (existing + incoming) state
function assertStatusRules({ status, contactOutcome, followUpAt, lostReason }) {
  if (status === "CONTACTED" && !contactOutcome) {
    throw new ApiError(400, "A contact outcome is required for contacted leads.");
  }
  if (
    status === "CONTACTED" &&
    contactOutcome === "FOLLOW_UP_REQUIRED" &&
    !followUpAt
  ) {
    throw new ApiError(400, "A follow-up date and time are required.");
  }
  if (status === "WON" && contactOutcome !== "INTERESTED") {
    throw new ApiError(400, "Only interested leads can be marked as won.");
  }
  if (status === "LOST" && !lostReason) {
    throw new ApiError(400, "Enter a reason for marking this lead as lost.");
  }
}

export async function createLead({ assignedToId, ...data }, access, assignAccess) {
  try {
    return await prisma.$transaction(async (tx) => {
      const assignee = assignedToId ? await findAssignee(tx, assignedToId, assignAccess) : null;
      const lead = await tx.lead.create({
        data: {
          ...(assignedToId ? { ...data, assignedToId } : withCreatorAssignment(data, access)),
          createdById: access.user.id,
        },
        include: leadInclude,
      });
      if (assignee) {
        await auditAssignment(tx, lead.id, null, assignedToId, access);
        await notifyAssigned(tx, { userId: assignee.user.id, leads: [lead], actorId: access.user.id });
      }
      return lead;
    });
  } catch (e) {
    if (e.code === "P2002")
      throw new ApiError(409, "A lead with this email already exists");
    throw e;
  }
}
export async function bulkCreateLeads(rows, access) {
  if (!rows.length) throw new ApiError(400, 'The file has no lead rows.');

  const result = {
    totalRows: rows.length,
    createdCount: 0,
    failedCount: 0,
    existingEmails: [], // emails that are already in the system
    failures: [], // [{ rowNumber, errors: [{ field, message }] }]
  };

  const optionalFields = [
    'businessName',
    'businessType',
    'source',
    'referredBy',
    'details',
    'followUpAt',
  ];

  // rowNumber -> list of problems (a row can have more than one)
  const problems = new Map();
  const addProblem = (rowNumber, field, message) => {
    if (!problems.has(rowNumber)) problems.set(rowNumber, []);
    problems.get(rowNumber).push({ field, message });
  };

  /* ---------- 1. Validate the fields of every row ---------- */

  const valid = []; // { rowNumber, data }

  for (const { rowNumber, data } of rows) {
    const normalized = { ...data };
    for (const field of optionalFields) {
      if (typeof normalized[field] === 'string' && !normalized[field].trim()) {
        delete normalized[field];
      }
    }

    const parsed = createLeadSchema.safeParse(normalized);
    if (!parsed.success) {
      for (const { path, message } of parsed.error.issues) {
        addProblem(rowNumber, path.join('.'), message);
      }
      continue;
    }
    valid.push({ rowNumber, data: parsed.data });
  }

  /* ---------- 2. The same email twice inside the file ---------- */

  const emailKey = (email) => email.trim().toLowerCase();
  const firstRowByEmail = new Map();

  for (const { rowNumber, data } of valid) {
    const key = emailKey(data.email);
    if (firstRowByEmail.has(key)) {
      addProblem(
        rowNumber,
        'email',
        `Duplicate email in the file (first used in row ${firstRowByEmail.get(key)})`
      );
    } else {
      firstRowByEmail.set(key, rowNumber);
    }
  }

  /* ---------- 4. Emails that already exist in the system (one query) ---------- */

  const emails = [...firstRowByEmail.keys()]; // already lower-case
  if (emails.length) {
    // lower() makes the check case-insensitive: "A@x.com" and "a@x.com" are the same person
    const existing = await prisma.$queryRaw`
            SELECT lower(email) AS email FROM "Lead" WHERE lower(email) = ANY(${emails}::text[])
        `;
    const existingKeys = new Set(existing.map((r) => r.email));

    const shown = new Set();
    for (const { rowNumber, data } of valid) {
      const key = emailKey(data.email);
      if (existingKeys.has(key)) {
        addProblem(rowNumber, 'email', 'A lead with this email already exists');
        if (!shown.has(key)) {
          shown.add(key);
          result.existingEmails.push(data.email.trim());
        }
      }
    }
  }

  /* ---------- 5. Any problem at all: create nothing ---------- */

  result.failures = [...problems.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rowNumber, errors]) => ({ rowNumber, errors }));
  result.failedCount = result.failures.length;

  if (result.failedCount > 0) return result;

  /* ---------- 6. Everything is fine: create all leads in ONE insert ---------- */
  try {
    const created = await prisma.lead.createMany({
      data: valid.map(({ data }) => ({
        ...withCreatorAssignment(data, access),
        createdById: access.user.id,
      })),
    });
    result.createdCount = created.count;
  } catch (error) {
    // Someone created one of these emails after the check above: nothing is saved
    if (error.code === 'P2002') {
      throw new ApiError(
        409,
        'A lead with one of these emails was created while the file was being imported. Nothing was saved. Please upload the file again.'
      );
    }
    throw error;
  }

  return result;
}

export async function getAllLeads(q, access) {
  const {
    page,
    limit,
    status,
    contactOutcome,
    source,
    departmentId,
    assignedToId,
    search,
    followUpFrom,
    followUpTo,
    sortBy,
    order,
  } = q;

  const digits = search?.replace(/\D/g, "") ?? "";

  const where = {
 // AND keeps the scope and the department filter from overwriting each other:
    // both are conditions on assignedTo.
    AND: [
      leadScope(access),
      ...(departmentId ? [{ assignedTo: { departmentId } }] : []),
      ...(assignedToId
        ? [{ assignedToId: assignedToId === "UNASSIGNED" ? null : assignedToId }]
        : []),
    ],
    // Leads already converted to a seller are hidden from the list.
    seller: { is: null },
    ...(status && { status }),
    ...(contactOutcome && { contactOutcome }),
    ...(source && { source }),
    ...((followUpFrom || followUpTo) && {
      followUpAt: {
        ...(followUpFrom && { gte: followUpFrom }),
        ...(followUpTo && {
          lte: new Date(followUpTo.getTime() + 86_400_000 - 1),
        }),
      },
    }),
    ...(search && {
      OR: [
        { customerName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { businessName: { contains: search, mode: "insensitive" } },
        ...(digits.length >= 3 && digits !== search
          ? [{ phone: { contains: digits } }]
          : []),
      ],
    }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.lead.findMany({
      where,
      include: leadInclude,
      orderBy: { [sortBy]: order },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.lead.count({ where }),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getLeadById(id, access) {
  return findLeadInScope(id, access, { ...leadInclude, seller: { select: { id: true } } });
}

export async function updateLead(id, input, access, assignAccess) {
  const { followUp, assignedToId, ...data } = input;
  const found = await findLeadInScope(id, access);
  if (found.status === "WON" && found.convertedAt)
    throw new ApiError(409, "Converted leads cannot be edited");

  try {
    // One transaction: the contact, the new status and the new owner are saved together or not at all.
    return await prisma.$transaction(async (tx) => {
      if (followUp) await logFollowUp(tx, id, followUp, access);
      const existing = followUp ? await tx.lead.findUnique({ where: { id } }) : found;
      await assertLeadChange(tx, existing, data);

      if (assignedToId && assignedToId !== existing.assignedToId) {
        await assignInTransaction(tx, { leadIds: [id], assignedToId }, assignAccess);
      }

      // Clear stale fields when status moves away from them
      if (data.status && data.status !== "LOST") data.lostReason = null;
      if (data.status && data.status !== existing.status) data.statusChangedAt = new Date();
      const lead = await tx.lead.update({ where: { id }, data, include: leadInclude });
      if (lead.status === "WON" && existing.status !== "WON") {
        await notifyWon(tx, { lead, actorId: access.user.id });
      }
      return lead;
    });
  } catch (e) {
    if (e.code === "P2002")
      throw new ApiError(409, "A lead with this email already exists");
    throw e;
  }
}

async function assertLeadChange(tx, existing, data) {
  // A contact is recorded only as a follow-up row, so an edit can't overwrite the history.
  const changesOutcome =
    data.contactOutcome !== undefined && data.contactOutcome !== existing.contactOutcome;
  const reschedules =
    data.followUpAt !== undefined &&
    data.followUpAt?.getTime() !== existing.followUpAt?.getTime() &&
    existing.status !== "NEW"; // a new lead only has its first contact planned
  const replansMode =
    data.followUpMode !== undefined &&
    data.followUpMode !== existing.followUpMode &&
    existing.status !== "NEW";
  const skipsFirstContact = data.status === "CONTACTED" && existing.status === "NEW";
  if (changesOutcome || reschedules || replansMode || skipsFirstContact) {
    throw new ApiError(400, "Log a follow-up to change the contact outcome or the next follow-up date.");
  }

  if (data.status === "WON" && existing.status !== "WON") {
    const followUps = await tx.leadFollowUp.count({ where: { leadId: existing.id } });
    if (followUps === 0) {
      throw new ApiError(400, "Log at least one follow-up before marking this lead as Won.");
    }
  }

  assertStatusRules({ ...existing, ...data });

  if (data.status === "NEW" && existing.status !== "NEW") {
    throw new ApiError(400, "A lead cannot return to the new status.");
  }
  if (
    data.status === "LOST" &&
    existing.status !== "LOST" &&
    existing.contactOutcome !== "NOT_INTERESTED"
  ) {
    throw new ApiError(400, "A Not interested outcome is required to mark a lead as Lost.");
  }
}

// Who the user may assign leads to: active Sales employees in their scope. Managers hand
// leads out, they don't receive them, and other departments don't work on leads.
const assigneeWhere = ({ user, scope }) => ({
  AND: [
    scopeFor(user, scope, { ownerField: "id", departmentField: "departmentId" }),
    { user: { accountStatus: "ACTIVE", role: "EMPLOYEE" } },
    { department: { name: { startsWith: SALES_DEPARTMENT, mode: "insensitive" } } },
  ],
});

export async function listAssignees(access) {
  const employees = await prisma.employee.findMany({
    where: assigneeWhere(access),
    select: {
      id: true,
      user: { select: { name: true, role: true } },
      department: { select: { id: true, name: true } },
    },
    orderBy: { user: { name: "asc" } },
  });
  return employees.map(({ id, user, department }) => ({
    id,
    name: user.name,
    role: user.role,
    department,
  }));
}

async function findAssignee(tx, assignedToId, access) {
  const assignee = await tx.employee.findFirst({
    where: { AND: [{ id: assignedToId }, assigneeWhere(access)] },
    select: { id: true, user: { select: { id: true, name: true } } },
  });
  if (!assignee) throw new ApiError(400, "Select an active Sales employee you can assign leads to.");
  return assignee;
}

const auditAssignment = (tx, leadId, before, after, access) =>
  writeAudit(tx, {
    actorId: access.user.id,
    action: "LEAD_ASSIGNED",
    entity: "Lead",
    entityId: leadId,
    before: { assignedToId: before },
    after: { assignedToId: after },
  });

async function assignInTransaction(tx, { leadIds, assignedToId }, access) {
  const assignee = await findAssignee(tx, assignedToId, access);
  const leads = await tx.lead.findMany({
    where: { AND: [{ id: { in: leadIds } }, leadScope(access)] },
    select: { id: true, customerName: true, assignedToId: true, seller: { select: { id: true } } },
  });
  // All or nothing, so the user never has to work out which leads were left behind.
  if (leads.length !== leadIds.length) throw new ApiError(404, "One or more leads were not found.");
  // A seller's department comes from its lead, so moving the lead would move the seller too.
  if (leads.some((lead) => lead.seller)) {
    throw new ApiError(409, "Leads already converted to a seller can't be reassigned.");
  }

  const changed = leads.filter((lead) => lead.assignedToId !== assignedToId);
  await tx.lead.updateMany({
    where: { id: { in: changed.map((lead) => lead.id) } },
    data: { assignedToId },
  });
  for (const lead of changed) {
    await auditAssignment(tx, lead.id, lead.assignedToId, assignedToId, access);
  }
  await notifyAssigned(tx, { userId: assignee.user.id, leads: changed, actorId: access.user.id });
  return { assignedCount: changed.length, assignedTo: { id: assignee.id, name: assignee.user.name } };
}

export const assignLeads = (data, access) =>
  prisma.$transaction((tx) => assignInTransaction(tx, data, access));

const followUpInclude = { createdBy: { select: { id: true, name: true } } };

export async function listFollowUps(id, access) {
  await findLeadInScope(id, access);
  return prisma.leadFollowUp.findMany({
    where: { leadId: id },
    include: followUpInclude,
    orderBy: { createdAt: "desc" },
  });
}

// Adds one row to the history and copies its result to the lead. Logging a contact
// with a Lost lead re-opens it as Contacted.
async function logFollowUp(tx, id, { mode, outcome, notes, nextFollowUpAt, nextMode }, access) {
  const followUpNeeded = outcome === "FOLLOW_UP_REQUIRED";
  const nextDate = followUpNeeded ? nextFollowUpAt : null;
  const plannedMode = followUpNeeded ? nextMode ?? null : null;
  await tx.lead.updateMany({
    where: { id, status: { in: ["NEW", "LOST"] } },
    data: { statusChangedAt: new Date() },
  });
  // The status check is part of the update, so a lead marked Won a moment ago isn't re-opened.
  const updated = await tx.lead.updateMany({
    where: { id, status: { not: "WON" }, seller: { is: null } },
    data: { status: "CONTACTED", contactOutcome: outcome, followUpAt: nextDate, followUpMode: plannedMode, lostReason: null },
  });
  if (updated.count === 0) throw new ApiError(409, "This lead is already Won, so no more follow-ups can be logged.");

  return tx.leadFollowUp.create({
    data: { leadId: id, mode, outcome, notes, nextFollowUpAt: nextDate, nextMode: plannedMode, createdById: access.user.id },
    include: followUpInclude,
  });
}

export async function addFollowUp(id, data, access) {
  await findLeadInScope(id, access);
  return prisma.$transaction(async (tx) => {
    const followUp = await logFollowUp(tx, id, data, access);
    const lead = await tx.lead.findUnique({ where: { id }, include: leadInclude });
    return { followUp, lead };
  });
}

export async function deleteLead(id, access) {
  const lead = await findLeadInScope(id, access, { seller: { select: { id: true } } });
  if (lead.seller || lead.status === "WON") {
    throw new ApiError(
      409,
      "Won leads can't be deleted.",
    );
  }
  await prisma.lead.delete({ where: { id } });
}
