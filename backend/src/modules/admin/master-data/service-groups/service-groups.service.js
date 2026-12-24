import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";

const include = { _count: { select: { services: true } } };
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];

export const createGroup = (data) => prisma.serviceGroup.create({ data, include });

export const listGroups = async ({ page, limit, search, status }) => {
  const where = {
    ...(status && { status }),
    ...(search && { name: { contains: search, mode: "insensitive" } }),
  };

  const [groups, total] = await prisma.$transaction([
    prisma.serviceGroup.findMany({
      where, include, orderBy, skip: (page - 1) * limit, take: limit,
    }),
    prisma.serviceGroup.count({ where }),
  ]);

  return { groups, pagination: paginate(page, limit, total) };
};

export const listGroupOptions = () =>
  prisma.serviceGroup.findMany({
    where: { status: "ACTIVE" },
    orderBy,
    select: { id: true, name: true },
  });

export const getGroupById = async (id) => {
  const group = await prisma.serviceGroup.findUnique({ where: { id }, include });
  if (!group) throw httpError(404, "Service group not found.");
  return group;
};

export const updateGroup = async (id, data) => {
  await getGroupById(id);
  return prisma.serviceGroup.update({ where: { id }, data, include });
};

export const deleteGroup = async (id) => {
  const group = await getGroupById(id);
  if (group._count.services > 0) {
    throw httpError(
      409,
      `This group has ${group._count.services} service(s). Move them or deactivate the group.`,
    );
  }
  await prisma.serviceGroup.delete({ where: { id } });
};
