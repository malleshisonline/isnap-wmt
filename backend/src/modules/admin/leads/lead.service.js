import { prisma } from "../../../config/db.js";
import { ApiError } from "../../../utils/ApiError.js"; // or your own error class
import { scopeFor } from "../../../core/scope.js";
import { createLeadSchema } from "./lead.validation.js";

// A lead has no department of its own: it belongs to whoever it is assigned to.
// OWN = leads assigned to the user (assignedToId is an Employee id),
// DEPARTMENT = leads assigned to anyone in the user's department.
// Unassigned leads (e.g. fresh imports) are seen only with ALL scope, so Admin can assign them.
const leadScope = ({ user, scope }) =>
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

const leadInclude = {
  department: { select: { id: true, name: true } },
  createdBy: { select: { id: true } },
  assignedTo: {
    select: {
      id: true,
      user: { select: { name: true } },
      department: { select: { id: true, name: true } },
    },
  },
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
    throw new ApiError(400, "lostReason is required when status is LOST");
  }
}

export async function createLead(data, access) {
  try {
    return await prisma.lead.create({
      data: { ...withCreatorAssignment(data, access), createdById: access.user.id },
      include: leadInclude,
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

export async function updateLead(id, data, access) {
  const existing = await findLeadInScope(id, access);
  if (existing.status === "WON" && existing.convertedAt)
    throw new ApiError(409, "Converted leads cannot be edited");

  const merged = { ...existing, ...data };
  assertStatusRules(merged);

  if (data.status === "NEW" && existing.status !== "NEW") {
    throw new ApiError(400, "A lead cannot return to the new status.");
  }
  const outcomeMatchesStatus =
    merged.status === "CONTACTED" ||
    (merged.status === "WON" && merged.contactOutcome === "INTERESTED") ||
    (merged.status === "LOST" && merged.contactOutcome === "NOT_INTERESTED");
  if (data.contactOutcome != null && !outcomeMatchesStatus) {
    throw new ApiError(400, "Contact outcomes must match the lead's Contacted outcome and final status.");
  }
  if (
    data.status === "WON" &&
    (!["NEW", "CONTACTED", "WON"].includes(existing.status) ||
      merged.contactOutcome !== "INTERESTED")
  ) {
    throw new ApiError(400, "An Interested outcome is required to mark a lead as Won.");
  }
  if (
    data.status === "LOST" &&
    existing.status !== "LOST" &&
    (!["NEW", "CONTACTED"].includes(existing.status) ||
      merged.contactOutcome !== "NOT_INTERESTED")
  ) {
    throw new ApiError(400, "A Not interested outcome is required to mark a lead as Lost.");
  }

  // Clear stale fields when status moves away from them
  if (data.status && data.status !== "LOST") data.lostReason = null;

  try {
    return await prisma.lead.update({
      where: { id },
      data,
      include: leadInclude,
    });
  } catch (e) {
    if (e.code === "P2002")
      throw new ApiError(409, "A lead with this email already exists");
    throw e;
  }
}

export async function deleteLead(id, access) {
  const lead = await findLeadInScope(id, access, { seller: { select: { id: true } } });
  if (lead.seller || lead.status === "WON") {
    throw new ApiError(
      409,
      "Cannot delete a lead that was converted to a seller",
    );
  }
  await prisma.lead.delete({ where: { id } });
}
