import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";

const include = { _count: { select: { services: true } } };
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];

export const createMarketplace = (data) =>
  prisma.marketplace.create({ data, include });

export const listMarketplaces = async ({ page, limit, search, status, type }) => {
  const where = {
    ...(status && { status }),
    ...(type && { type }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const [marketplaces, total] = await prisma.$transaction([
    prisma.marketplace.findMany({
      where, include, orderBy, skip: (page - 1) * limit, take: limit,
    }),
    prisma.marketplace.count({ where }),
  ]);

  return { marketplaces, pagination: paginate(page, limit, total) };
};

export const listMarketplaceOptions = () =>
  prisma.marketplace.findMany({
    where: { status: "ACTIVE" },
    orderBy,
    select: { id: true, name: true, code: true, type: true, logoUrl: true },
  });

export const getMarketplaceById = async (id) => {
  const marketplace = await prisma.marketplace.findUnique({ where: { id }, include });
  if (!marketplace) throw httpError(404, "Marketplace not found.");
  return marketplace;
};

export const updateMarketplace = async (id, data) => {
  await getMarketplaceById(id);
  return prisma.marketplace.update({ where: { id }, data, include });
};

export const deleteMarketplace = async (id) => {
  const marketplace = await getMarketplaceById(id);
  if (marketplace._count.services > 0) {
    throw httpError(
      409,
      `This marketplace is linked to ${marketplace._count.services} service(s). Deactivate it instead.`,
    );
  }
  await prisma.marketplace.delete({ where: { id } });
};
