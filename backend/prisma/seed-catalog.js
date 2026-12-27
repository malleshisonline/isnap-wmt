import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { env } from "../src/config/env.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.databaseUrl }),
});

const groups = [
  {
    name: "General",
    description: "Default group for existing services",
    sortOrder: 0,
    status: "ACTIVE",
  },
  {
    name: "MarketPlace Management",
    description: null,
    sortOrder: 1,
    status: "ACTIVE",
  },
];

const marketplaces = [
  { name: "Amazon", code: "AMAZON", type: "ECOMMERCE", sortOrder: 0, status: "ACTIVE" },
  { name: "Blinkit", code: "BLINKIT", type: "QUICK_COMMERCE", sortOrder: 0, status: "ACTIVE" },
  { name: "Flipkart", code: "FLIPKART", type: "ECOMMERCE", sortOrder: 1, status: "ACTIVE" },
  { name: "Myntra", code: "MYNTRA", type: "ECOMMERCE", sortOrder: 2, status: "ACTIVE" },
];

const allMarketplaces = [
  { code: "AMAZON", price: null },
  { code: "BLINKIT", price: null },
  { code: "FLIPKART", price: null },
  { code: "MYNTRA", price: null },
];

const services = [
  {
    name: "Brand Store Creation",
    serviceCode: "STORE-CREATION",
    group: "General",
    department: "tech team",
    pricingModel: "FIXED",
    tiers: [{ label: "Standard", basePrice: 100000 }],
  },
  {
    name: "Catalogue Listing",
    serviceCode: "LISTING",
    description: "Listing products to Selected MarketPlaces",
    group: "MarketPlace Management",
    department: "KAM",
    pricingModel: "PER_PRODUCT",
    needsMarketplaces: true,
    marketplaces: allMarketplaces,
    unitPrice: 250,
    imagePricePerImage: 50,
    imagesPerProduct: 4,
  },
  {
    name: "Kam",
    serviceCode: "KAM",
    group: "MarketPlace Management",
    department: "KAM",
    pricingModel: "FIXED",
    tiers: [{ label: "Standard", basePrice: 2500 }],
  },
  {
    name: "Logistics",
    serviceCode: "LOGISTICS",
    group: "General",
    department: "KAM",
    pricingModel: "FIXED",
    tiers: [{ label: "Standard", basePrice: 100000 }],
  },
  {
    name: "Photo/video Shoot",
    serviceCode: "SHOOT",
    group: "General",
    department: "KAM",
    pricingModel: "TIERED",
    tiers: [{
      label: "Standard",
      minProducts: 1,
      maxProducts: 50,
      basePrice: 10000,
    }],
  },
  {
    name: "Business Launch",
    serviceCode: "BUSINESS-LAUNCH",
    group: "MarketPlace Management",
    department: "KAM",
    pricingModel: "MARKETPLACE",
    needsMarketplaces: true,
    marketplaces: [
      { code: "AMAZON", price: 5000 },
      { code: "BLINKIT", price: 11000 },
      { code: "FLIPKART", price: 5000 },
      { code: "MYNTRA", price: 5000 },
    ],
  },
].map((service) => ({
  description: null,
  conditions: null,
  status: "ACTIVE",
  sortOrder: 0,
  fromPrice: null,
  taxRate: null,
  needsMarketplaces: false,
  unitPrice: null,
  imagePricePerImage: null,
  imagesPerProduct: null,
  marketplaces: [],
  tiers: [],
  durations: [],
  salesBands: [],
  ...service,
}));

const serviceRelations = (service, replace) => {
  const manyRelation = (create) => ({
    ...(replace ? { deleteMany: {} } : {}),
    create,
  });

  return {
    group: { connect: { name: service.group } },
    department: { connect: { name: service.department } },
    marketplaces: manyRelation(
      service.marketplaces.map(({ code, price }) => ({
        marketplace: { connect: { code } },
        price,
      })),
    ),
    priceTiers: manyRelation(
      service.tiers.map((tier, sortOrder) => ({
        label: tier.label,
        minProducts: tier.minProducts ?? null,
        maxProducts: tier.maxProducts ?? null,
        basePrice: tier.basePrice,
        extraMarketplacePrice: tier.extraMarketplacePrice ?? 0,
        isCustomQuote: tier.isCustomQuote ?? false,
        sortOrder,
      })),
    ),
    durations: manyRelation(
      service.durations.map((duration) => ({
        ...duration,
      })),
    ),
    salesBands: manyRelation(
      service.salesBands.map((band, sortOrder) => ({
        ...band,
        sortOrder,
      })),
    ),
  };
};

async function main() {
  await prisma.$transaction(async (tx) => {
    for (const group of groups) {
      await tx.serviceGroup.upsert({
        where: { name: group.name },
        update: group,
        create: group,
      });
    }

    for (const marketplace of marketplaces) {
      await tx.marketplace.upsert({
        where: { code: marketplace.code },
        update: marketplace,
        create: marketplace,
      });
    }

    for (const departmentName of new Set(services.map(({ department }) => department))) {
      await tx.department.upsert({
        where: { name: departmentName },
        update: {},
        create: { name: departmentName },
      });
    }

    for (const service of services) {
      const fields = {
        name: service.name,
        serviceCode: service.serviceCode,
        description: service.description,
        conditions: service.conditions,
        status: service.status,
        sortOrder: service.sortOrder,
        pricingModel: service.pricingModel,
        fromPrice: service.fromPrice,
        taxRate: service.taxRate,
        needsMarketplaces: service.needsMarketplaces,
        unitPrice: service.unitPrice,
        imagePricePerImage: service.imagePricePerImage,
        imagesPerProduct: service.imagesPerProduct,
      };
      const relations = serviceRelations(service, true);
      await tx.service.upsert({
        where: { serviceCode: service.serviceCode },
        update: { ...fields, ...relations },
        create: { ...fields, ...serviceRelations(service, false) },
      });
    }
  });

  console.log(
    `Seeded ${groups.length} service groups, ${marketplaces.length} marketplaces, and ${services.length} services.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
