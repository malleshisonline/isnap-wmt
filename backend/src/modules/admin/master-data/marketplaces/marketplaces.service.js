import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";
import { assertLiveServicesReady } from "../services/services.readiness.js";

const include = {
  segment: { select: { id: true, name: true, status: true } },
  _count: { select: { services: true } },
};
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];

// A new choice must be an active segment; keeping the current one is always fine
const assertSegment = async (segmentId) => {
  const segment = await prisma.marketplaceSegment.findFirst({
    where: { id: segmentId, status: "ACTIVE" },
    select: { id: true },
  });
  if (!segment) throw httpError(400, "Select an active segment.");
};

export const createMarketplace = async (data) => {
  await assertSegment(data.segmentId);
  return prisma.marketplace.create({ data, include });
};

export const listMarketplaces = async ({ page, limit, search, status, segmentId }) => {
  const where = {
    ...(status && { status }),
    ...(segmentId && { segmentId }),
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
    orderBy: [{ segment: { sortOrder: "asc" } }, ...orderBy],
    select: {
      id: true, name: true, code: true, logoUrl: true,
      segment: { select: { id: true, name: true, status: true } },
    },
  });

export const getMarketplaceById = async (id) => {
  const marketplace = await prisma.marketplace.findUnique({ where: { id }, include });
  if (!marketplace) throw httpError(404, "Marketplace not found.");
  return marketplace;
};

export const updateMarketplace = async (id, data) => {
  const current = await getMarketplaceById(id);
  const moved = data.segmentId && data.segmentId !== current.segmentId;
  if (moved) await assertSegment(data.segmentId);

  return prisma.$transaction(async (tx) => {
    const marketplace = await tx.marketplace.update({ where: { id }, data, include });
    // A new segment or status can leave a live service offering something without a price
    if (moved || (data.status && data.status !== current.status)) {
      await assertLiveServicesReady(tx, { marketplaces: { some: { marketplaceId: id } } });
    }
    return marketplace;
  });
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
