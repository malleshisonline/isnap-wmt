import { prisma } from "../../../config/db.js";
import { ApiError } from "../../../utils/ApiError.js"; // or your own error class
import { createLeadSchema } from "./lead.validation.js";

const leadInclude = {
  department: { select: { id: true, name: true } },
  createdBy: { select: { id: true } },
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

export async function createLead(data, adminId) {

  try {
    return await prisma.lead.create({
      data: { ...data, createdById: adminId },
      include: leadInclude,
    });
  } catch (e) {
    if (e.code === "P2002")
      throw new ApiError(409, "A lead with this email already exists");
    throw e;
  }
}
export async function bulkCreateLeads(rows, adminId) {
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
      data: valid.map(({ data }) => ({ ...data, createdById: adminId })),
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

export async function getAllLeads(q) {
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
    seller: { is: null },
    ...(status && { status }),
    ...(contactOutcome && { contactOutcome }),
    ...(source && { source }),
    ...(departmentId && { departmentId }),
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

export async function getLeadById(id) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { ...leadInclude, seller: { select: { id: true } } },
  });
  if (!lead) throw new ApiError(404, "Lead not found");
  return lead;
}

export async function updateLead(id, data) {
  const existing = await prisma.lead.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "Lead not found");
  if (existing.status === "WON" && existing.convertedAt)
    throw new ApiError(409, "Converted leads cannot be edited");

  if (data.departmentId) {
    const department = await prisma.department.findUnique({
      where: { id: data.departmentId },
      select: { id: true },
    });
    if (!department) throw new ApiError(404, "Department not found");
  }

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

export async function deleteLead(id) {
  const lead = await prisma.lead.findUnique({
    where: { id },
    include: { seller: { select: { id: true } } },
  });
  if (!lead) throw new ApiError(404, "Lead not found");
  if (lead.seller || lead.status === "WON") {
    throw new ApiError(
      409,
      "Cannot delete a lead that was converted to a seller",
    );
  }
  await prisma.lead.delete({ where: { id } });
}
