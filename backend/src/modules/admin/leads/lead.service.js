import { prisma } from "../../../config/db.js";
import { ApiError } from "../../../utils/ApiError.js"; // or your own error class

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

export async function createLead(data, adminId) {
  const department = await prisma.department.findUnique({
    where: { id: data.departmentId },
    select: { id: true },
  });
  if (!department) throw new ApiError(404, "Department not found");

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

export async function getAllLeads(q) {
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
  if (existing.status === "WON")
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
