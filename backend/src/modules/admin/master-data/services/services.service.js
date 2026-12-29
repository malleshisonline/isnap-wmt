import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";
import { presentPlan } from "../plans/plans.service.js";
import { previewSelection } from "./services.pricing.js";
import { assertReady, CATALOGUE, lockService } from "./services.readiness.js";
import { missingForSale } from "./services.rules.js";

const include = {
  group: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  ...CATALOGUE,
};
const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];

const presentService = ({ marketplaces, pricingPlans, ...service }) => ({
  ...service,
  marketplaces: marketplaces.map(({ marketplace }) => marketplace),
  pricingPlans: pricingPlans.map(presentPlan),
  missing: missingForSale({ ...service, marketplaces, pricingPlans }),
});

const findService = async (id, client = prisma) => {
  const service = await client.service.findUnique({ where: { id }, include });
  if (!service) throw httpError(404, "Service not found.");
  return service;
};

const assertExists = async (model, id, label) => {
  const found = await prisma[model].findUnique({ where: { id }, select: { id: true } });
  if (!found) throw httpError(400, `The selected ${label} does not exist.`);
};

const assertLinks = async ({ groupId, departmentId }) => {
  if (groupId) await assertExists("serviceGroup", groupId, "service group");
  if (departmentId) await assertExists("department", departmentId, "department");
};

// Runs a change, then undoes it if it would leave a live service unsellable
const changeService = (id, change) =>
  prisma.$transaction(async (tx) => {
    await lockService(tx, id);
    const current = await findService(id, tx);
    await change(tx, current);
    const service = await findService(id, tx);
    if (service.status === "ACTIVE") assertReady(service);
    return presentService(service);
  });

export const createService = async (data) => {
  await assertLinks(data);
  // Starts inactive: it has no marketplaces or prices yet
  const service = await prisma.service.create({ data: { ...data, status: "INACTIVE" }, include });
  return presentService(service);
};

export const updateService = async (id, data) => {
  await assertLinks(data);
  return changeService(id, (tx) => tx.service.update({ where: { id }, data }));
};

export const updateServiceStatus = (id, status) =>
  changeService(id, (tx) => tx.service.update({ where: { id }, data: { status } }));

export const setServiceMarketplaces = (id, { needsMarketplaces, marketplaceIds }) =>
  changeService(id, async (tx, current) => {
    const wanted = needsMarketplaces ? [...new Set(marketplaceIds)] : [];
    const linked = current.marketplaces.map(({ marketplace }) => marketplace.id);
    const added = wanted.filter((marketplaceId) => !linked.includes(marketplaceId));

    // Only newly ticked marketplaces must be active; ones already linked can stay
    const active = await tx.marketplace.count({ where: { id: { in: added }, status: "ACTIVE" } });
    if (active !== added.length) {
      throw httpError(400, "One of the selected marketplaces is missing or inactive.");
    }

    await tx.service.update({
      where: { id },
      data: {
        needsMarketplaces,
        marketplaces: {
          deleteMany: { marketplaceId: { notIn: wanted } },
          create: added.map((marketplaceId) => ({ marketplaceId })),
        },
      },
    });
  });

export const listServices = async ({ page, limit, search, status, departmentId, groupId }) => {
  const where = {
    ...(status && { status }),
    ...(departmentId && { departmentId }),
    ...(groupId && { groupId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { serviceCode: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { group: { name: { contains: search, mode: "insensitive" } } },
        { department: { name: { contains: search, mode: "insensitive" } } },
      ],
    }),
  };

  const [services, total] = await prisma.$transaction([
    prisma.service.findMany({
      where,
      include,
      orderBy: [{ group: { sortOrder: "asc" } }, ...orderBy],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.service.count({ where }),
  ]);

  return { services: services.map(presentService), pagination: paginate(page, limit, total) };
};

export const listServiceOptions = async () => {
  const services = await prisma.service.findMany({ where: { status: "ACTIVE" }, orderBy, include });
  return services.map(presentService);
};

export const getServiceById = async (id) => presentService(await findService(id));

export const previewPrice = async (id, selection) => previewSelection(await findService(id), selection);

export const deleteService = async (id) => {
  await findService(id);

  const inUse = await prisma.serviceOrderItem.count({ where: { serviceId: id } });
  if (inUse > 0) {
    throw httpError(
      409,
      `This service is used in ${inUse} order(s) and cannot be deleted. Deactivate it instead.`,
    );
  }

  await prisma.$transaction([
    prisma.pricingPlan.deleteMany({ where: { serviceId: id } }),
    prisma.service.delete({ where: { id } }),
  ]);
};
