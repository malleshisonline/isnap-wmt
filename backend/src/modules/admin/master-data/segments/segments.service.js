import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";
import { assertLiveServicesReady } from "../services/services.readiness.js";

const include = { _count: { select: { marketplaces: true } } };
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];

export const createSegment = (data) => prisma.marketplaceSegment.create({ data, include });

export const listSegments = async ({ page, limit, search, status }) => {
  const where = {
    ...(status && { status }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { code: { contains: search, mode: "insensitive" } },
      ],
    }),
  };

  const [segments, total] = await prisma.$transaction([
    prisma.marketplaceSegment.findMany({
      where, include, orderBy, skip: (page - 1) * limit, take: limit,
    }),
    prisma.marketplaceSegment.count({ where }),
  ]);

  return { segments, pagination: paginate(page, limit, total) };
};

export const listSegmentOptions = () =>
  prisma.marketplaceSegment.findMany({
    where: { status: "ACTIVE" },
    orderBy,
    select: { id: true, name: true, code: true },
  });

export const getSegmentById = async (id) => {
  const segment = await prisma.marketplaceSegment.findUnique({ where: { id }, include });
  if (!segment) throw httpError(404, "Segment not found.");
  return segment;
};

export const updateSegment = async (id, data) => {
  const current = await getSegmentById(id);
  return prisma.$transaction(async (tx) => {
    const segment = await tx.marketplaceSegment.update({ where: { id }, data, include });
    if (data.status && data.status !== current.status) {
      await assertLiveServicesReady(tx, {
        marketplaces: { some: { marketplace: { segmentId: id } } },
      });
    }
    return segment;
  });
};

export const deleteSegment = async (id) => {
  const segment = await getSegmentById(id);
  if (segment._count.marketplaces > 0) {
    throw httpError(
      409,
      `This segment has ${segment._count.marketplaces} marketplace(s). Move them or deactivate the segment.`,
    );
  }
  const prices = await prisma.pricingRate.count({ where: { segmentId: id } });
  if (prices > 0) {
    throw httpError(409, `This segment is used in ${prices} service price(s). Deactivate it instead.`);
  }
  await prisma.marketplaceSegment.delete({ where: { id } });
};
