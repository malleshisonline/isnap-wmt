import { prisma } from "../../../config/db.js";
import { ApiError } from "../../../utils/ApiError.js"; // or your own error class
import { scopeFor } from "../../../core/scope.js";

// OWN = leads the user created (leads have no assignee yet), DEPARTMENT = the user's department.
const leadScope = ({ user, scope }) =>
  scopeFor(user, scope, {
    ownerField: "createdById",
    ownerIsUser: true,
    departmentField: "departmentId",
  });

// Users without ALL scope may only put leads in their own department.
function assertDepartmentAllowed(departmentId, { user, scope }) {
  if (user.role === "ADMIN" || scope === "ALL") return;
  if (departmentId !== user.departmentId) {
    throw new ApiError(403, "You can only add leads to your own department");
  }
}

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
};

// Cross-field rules need the merged (existing + incoming) state
function assertStatusRules({ status, followUpAt, lostReason }) {
  if (status === "FOLLOW_UP" && !followUpAt) {
    throw new ApiError(400, "followUpAt is required when status is FOLLOW_UP");
  }
  if (status === "LOST" && !lostReason) {
    throw new ApiError(400, "lostReason is required when status is LOST");
  }
}

export async function createLead(data, access) {
  assertDepartmentAllowed(data.departmentId, access);
  const department = await prisma.department.findUnique({
    where: { id: data.departmentId },
    select: { id: true },
  });
  if (!department) throw new ApiError(404, "Department not found");

  try {
    return await prisma.lead.create({
      data: { ...data, createdById: access.user.id },
      include: leadInclude,
    });
  } catch (e) {
    if (e.code === "P2002")
      throw new ApiError(409, "A lead with this email already exists");
    throw e;
  }
}

export async function getAllLeads(q, access) {
  const {
    page,
    limit,
    status,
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
    ...leadScope(access),
    ...(status && { status }),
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

export async function getLeadById(id, access) {
  return findLeadInScope(id, access, { ...leadInclude, seller: { select: { id: true } } });
}

export async function updateLead(id, data, access) {
  const existing = await findLeadInScope(id, access);
  if (existing.status === "WON")
    throw new ApiError(409, "Converted leads cannot be edited");

  if (data.departmentId) {
    assertDepartmentAllowed(data.departmentId, access);
    const department = await prisma.department.findUnique({
      where: { id: data.departmentId },
      select: { id: true },
    });
    if (!department) throw new ApiError(404, "Department not found");
  }

  const merged = { ...existing, ...data };
  assertStatusRules(merged);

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
