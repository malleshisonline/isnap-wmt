import { prisma } from "../../../../config/db.js";
import { httpError, paginate } from "../catalogue.shared.js";
import { checkServiceRules } from "./services.rules.js";
import { calculatePrice, startingPrice } from "./services.pricing.js";

const include = {
  group: { select: { id: true, name: true } },
  department: { select: { id: true, name: true } },
  marketplaces: {
    orderBy: { marketplace: { sortOrder: "asc" } },
    include: {
      marketplace: {
        select: { id: true, name: true, code: true, type: true, logoUrl: true, status: true },
      },
    },
  },
  priceTiers: { orderBy: { sortOrder: "asc" } },
  durations: { orderBy: { months: "asc" } },
  salesBands: { orderBy: { sortOrder: "asc" } },
};

const orderBy = [{ sortOrder: "asc" }, { name: "asc" }];
export const presentService = (service) => ({
  ...service,
  fromPrice: service.fromPrice == null ? null : service.fromPrice / 100,
  unitPrice: service.unitPrice == null ? null : service.unitPrice / 100,
  imagePricePerImage: service.imagePricePerImage == null ? null : service.imagePricePerImage / 100,
  startingPrice: startingPrice(service),
  marketplaces: service.marketplaces.map((m) => ({
    ...m.marketplace,
    price: m.price == null ? null : m.price / 100,
  })),
  priceTiers: service.priceTiers.map((t) => ({
    ...t,
    basePrice: t.basePrice == null ? null : t.basePrice / 100,
    extraMarketplacePrice: t.extraMarketplacePrice / 100,
  })),
  durations: service.durations.map((d) => ({ ...d, priceFactor: d.priceFactor / 1000 })),
  salesBands: service.salesBands.map((band) => ({
    ...band,
    minSales: Number(band.minSales) / 100,
    maxSales: band.maxSales == null ? null : Number(band.maxSales) / 100,
    commissionPercent: band.commissionBps / 100,
  })),
});

const findService = async (id) => {
  const service = await prisma.service.findUnique({ where: { id }, include });
  if (!service) throw httpError(404, "Service not found.");
  return service;
};

const assertExists = async (model, id, label) => {
  const found = await prisma[model].findUnique({ where: { id }, select: { id: true } });
  if (!found) throw httpError(400, `The selected ${label} does not exist.`);
};

// Only newly added marketplaces must be active; ones already linked can stay
const assertMarketplaces = async (ids, alreadyLinked = []) => {
  const added = ids.filter((id) => !alreadyLinked.includes(id));
  if (!added.length) return;
  const count = await prisma.marketplace.count({
    where: { id: { in: added }, status: "ACTIVE" },
  });
  if (count !== added.length) {
    throw httpError(400, "One of the selected marketplaces is missing or inactive.");
  }
};

const tierData = (t) => ({
  label: t.label,
  minProducts: t.minProducts ?? null,
  maxProducts: t.maxProducts ?? null,
  basePrice: t.basePrice == null ? null : Math.round(t.basePrice * 100),
  extraMarketplacePrice: Math.round((t.extraMarketplacePrice ?? 0) * 100),
  isCustomQuote: Boolean(t.isCustomQuote),
  sortOrder: t.sortOrder,
});

const durationData = (d) => ({
  months: d.months,
  label: d.label,
  priceFactor: Math.round(d.priceFactor * 1000),
  isDefault: Boolean(d.isDefault),
});

const marketplaceData = (rows) => rows.map(({ marketplaceId, price }) => ({
  marketplaceId,
  price: price == null ? null : Math.round(price * 100),
}));
const salesBandData = (rows) => rows.map((band, sortOrder) => ({ ...band, sortOrder }));

export const createService = async (data) => {
  const {
    marketplaceIds, marketplacePrices, priceTiers, durations, salesBands,
    fromPrice, unitPrice, imagePricePerImage, imagesPerProduct, ...base
  } = data;
  const rules = checkServiceRules(data);

  await assertExists("serviceGroup", base.groupId, "service group");
  await assertExists("department", base.departmentId, "department");
  await assertMarketplaces(rules.marketplaceIds);

  const service = await prisma.service.create({
    data: {
      ...base,
      fromPrice: rules.fromPrice == null ? null : Math.round(rules.fromPrice * 100),
      needsMarketplaces: rules.needsMarketplaces,
      unitPrice: rules.unitPrice == null ? null : Math.round(rules.unitPrice * 100),
      imagePricePerImage: rules.imagePricePerImage == null ? null : Math.round(rules.imagePricePerImage * 100),
      imagesPerProduct: rules.imagesPerProduct,
      marketplaces: { create: marketplaceData(rules.marketplacePrices) },
      priceTiers: { create: rules.priceTiers.map(tierData) },
      durations: { create: rules.durations.map(durationData) },
      salesBands: { create: salesBandData(rules.salesBands) },
    },
    include,
  });
  return presentService(service);
};

const PRICING_KEYS = [
  "pricingModel", "fromPrice", "needsMarketplaces", "marketplaceIds", "marketplacePrices",
  "priceTiers", "durations", "unitPrice", "imagePricePerImage", "imagesPerProduct", "salesBands",
];

export const updateService = async (id, data) => {
  const current = presentService(await findService(id));
  const {
    marketplaceIds, marketplacePrices, priceTiers, durations, salesBands,
    fromPrice, unitPrice, imagePricePerImage, imagesPerProduct, ...base
  } = data;

  if (base.groupId) await assertExists("serviceGroup", base.groupId, "service group");
  if (base.departmentId) await assertExists("department", base.departmentId, "department");

  let pricing = {};
  // Tiers are only rewritten when pricing changes, so their ids stay stable otherwise
  if (PRICING_KEYS.some((key) => data[key] !== undefined)) {
    const linked = current.marketplaces.map((m) => m.id);
    const rules = checkServiceRules({
      pricingModel: data.pricingModel ?? current.pricingModel,
      fromPrice: fromPrice !== undefined ? fromPrice : current.fromPrice,
      needsMarketplaces: data.needsMarketplaces ?? current.needsMarketplaces,
      marketplaceIds: marketplaceIds ?? linked,
      marketplacePrices: marketplacePrices ?? current.marketplaces.map((m) => ({
        marketplaceId: m.id,
        price: m.price,
      })),
      priceTiers: priceTiers ?? current.priceTiers,
      durations: durations ?? current.durations,
      unitPrice: unitPrice !== undefined ? unitPrice : current.unitPrice,
      imagePricePerImage: imagePricePerImage !== undefined ? imagePricePerImage : current.imagePricePerImage,
      imagesPerProduct: imagesPerProduct !== undefined ? imagesPerProduct : current.imagesPerProduct,
      salesBands: salesBands ?? current.salesBands,
    });
    await assertMarketplaces(rules.marketplaceIds, linked);

    pricing = {
      fromPrice: rules.fromPrice == null ? null : Math.round(rules.fromPrice * 100),
      needsMarketplaces: rules.needsMarketplaces,
      unitPrice: rules.unitPrice == null ? null : Math.round(rules.unitPrice * 100),
      imagePricePerImage: rules.imagePricePerImage == null ? null : Math.round(rules.imagePricePerImage * 100),
      imagesPerProduct: rules.imagesPerProduct,
      marketplaces: { deleteMany: {}, create: marketplaceData(rules.marketplacePrices) },
      priceTiers: { deleteMany: {}, create: rules.priceTiers.map(tierData) },
      durations: { deleteMany: {}, create: rules.durations.map(durationData) },
      salesBands: { deleteMany: {}, create: salesBandData(rules.salesBands) },
    };
  }

  const service = await prisma.service.update({
    where: { id },
    data: { ...base, ...pricing },
    include,
  });
  return presentService(service);
};

export const listServices = async ({
  page, limit, search, status, departmentId, groupId, pricingModel,
}) => {
  const where = {
    ...(status && { status }),
    ...(departmentId && { departmentId }),
    ...(groupId && { groupId }),
    ...(pricingModel && { pricingModel }),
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

// Dropdown for the Create Seller screen
export const listServiceOptions = async () => {
  const services = await prisma.service.findMany({
    where: { status: "ACTIVE" },
    orderBy,
    include,
  });
  return services.map(presentService);
};

export const getServiceById = async (id) => presentService(await findService(id));

export const updateServiceStatus = async (id, status) => {
  await findService(id);
  return prisma.service.update({
    where: { id },
    data: { status },
    select: { id: true, status: true },
  });
};

export const previewPrice = async (id, {
  tierId, marketplaceIds, durationMonths, productCount, imageCreation, salesAmount,
}) => {
  const service = await findService(id);
  const selected = [...new Set(marketplaceIds)];

  if (service.needsMarketplaces) {
    const linked = service.marketplaces.map((m) => m.marketplaceId);
    if (!selected.length) throw httpError(400, "Choose at least one marketplace.");
    if (selected.some((m) => !linked.includes(m))) {
      throw httpError(400, "A selected marketplace is not offered for this service.");
    }
  }

  if (durationMonths && !service.durations.some((d) => d.months === durationMonths)) {
    throw httpError(400, "That duration is not offered for this service.");
  }

  return calculatePrice(service, {
    tierId,
    marketplaceIds: selected,
    durationMonths,
    productCount,
    imageCreation,
    salesAmount: salesAmount == null ? undefined : Math.round(salesAmount * 100),
  });
};

export const deleteService = async (id) => {
  await findService(id);

  const inUse = await prisma.sellerService.count({ where: { serviceId: id } });
  if (inUse > 0) {
    throw httpError(
      409,
      `This service is used by ${inUse} seller(s) and cannot be deleted. Deactivate it instead.`,
    );
  }

  await prisma.service.delete({ where: { id } });
};
