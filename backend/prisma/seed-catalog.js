// Seeds the Marketplace Services catalogue from the iSnap Marketplace Services PDF (2026).
// Safe to re-run: it only adds what is missing and never overwrites admin changes.
// Money is in paise and excludes GST. Percentages are in basis points (1800 = 18%).
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { env } from "../src/config/env.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.databaseUrl }),
});

const rupees = (amount) => amount * 100;
const LAKH = 100_000;
const CRORE = 10_000_000;
const GST_RATE_BPS = 1800;

const GROUP = {
  name: "Marketplace Services",
  description: "Launch, list and grow your brand on every major marketplace",
};
// Department that delivers each service. Anything not listed goes to the catalog team.
const CATALOG_TEAM = "Catalog";
const DEPARTMENTS = { KEY_ACCOUNT_MGMT: "KAM" };

// aliases = names already used for the same marketplace in older databases
const SEGMENTS = [
  {
    code: "NATIONAL",
    name: "National Marketplaces",
    marketplaces: [
      { code: "AMAZON_IN", name: "Amazon.in", aliases: ["Amazon"] },
      { code: "FLIPKART", name: "Flipkart" },
      { code: "SHOPSY", name: "Shopsy" },
      { code: "JIOMART", name: "JioMart" },
      { code: "SNAPDEAL", name: "Snapdeal" },
      { code: "DMART_READY", name: "DMart Ready" },
      { code: "ONDC", name: "ONDC Network" },
      // Not in the PDF: added by the team as a national marketplace
      { code: "MEESHO", name: "Meesho", aliases: ["Mesho"] },
    ],
  },
  {
    code: "CATEGORY",
    name: "Category Specialists",
    marketplaces: [
      { code: "MYNTRA", name: "Myntra" },
      { code: "AJIO", name: "AJIO" },
      { code: "NYKAA", name: "Nykaa" },
      { code: "TIRA", name: "Tira Beauty" },
      { code: "TATA_CLIQ", name: "Tata CLiQ" },
      { code: "TATA_1MG", name: "Tata 1mg" },
      { code: "FIRSTCRY", name: "FirstCry" },
    ],
  },
  {
    code: "B2B",
    name: "B2B and Wholesale",
    marketplaces: [
      { code: "AMAZON_BUSINESS", name: "Amazon Business" },
      { code: "FLIPKART_WHOLESALE", name: "Flipkart Wholesale" },
      { code: "UDAAN", name: "Udaan" },
      { code: "MOGLIX", name: "Moglix" },
      { code: "INDUSTRYBUYING", name: "Industrybuying" },
    ],
  },
  {
    code: "QUICK_COMMERCE",
    name: "Quick Commerce and Grocery",
    marketplaces: [
      { code: "BLINKIT", name: "Blinkit" },
      { code: "ZEPTO", name: "Zepto" },
      { code: "SWIGGY_INSTAMART", name: "Swiggy Instamart" },
      { code: "BIGBASKET", name: "BigBasket" },
      { code: "AMAZON_FRESH", name: "Amazon Fresh" },
      { code: "FLIPKART_MINUTES", name: "Flipkart Minutes" },
    ],
  },
  {
    code: "INTERNATIONAL",
    name: "International Marketplaces",
    marketplaces: [
      { code: "AMAZON_COM", name: "Amazon.com" },
      { code: "EBAY", name: "eBay" },
      { code: "WALMART", name: "Walmart" },
      { code: "NOON", name: "Noon" },
      { code: "ETSY", name: "Etsy" },
    ],
  },
];

// A rate with no segment is the plan's default rate
const SERVICES = [
  {
    serviceCode: "BRAND_LAUNCH",
    name: "Brand Launch and Setup",
    description: "One-time account setup and launch on each marketplace",
    turnaround: "Up to 10 working days (national), 60 days (quick commerce), 20 days (international)",
    inclusions: [
      "Business and category assessment",
      "Seller registration and KYC verification",
      "GST, PAN and bank account linking",
      "Brand registration and brand registry",
      "Category and product approvals",
      "Shipping, fulfilment and return settings",
      "Tax, invoice and settlement settings",
      "Account health check before go-live",
    ],
    plans: [
      {
        code: "STANDARD",
        name: "Standard",
        basis: "PER_MARKETPLACE",
        billingCycle: "ONE_TIME",
        rates: [
          { segment: "NATIONAL", unitAmount: rupees(5000), turnaround: "Up to 10 working days" },
          { segment: "CATEGORY", unitAmount: rupees(5000), turnaround: "Up to 10 working days" },
          { segment: "B2B", unitAmount: rupees(5000), turnaround: "Up to 10 working days" },
          { segment: "QUICK_COMMERCE", unitAmount: rupees(11000), turnaround: "Up to 60 days" },
          { segment: "INTERNATIONAL", unitAmount: rupees(11000), turnaround: "Up to 20 days" },
        ],
      },
    ],
  },
  {
    serviceCode: "CATALOGUE_LIVE",
    name: "Catalogue Live",
    description: "One-time product listing, priced per SKU on each marketplace",
    turnaround: "5 to 7 working days per 50 SKUs, per platform",
    inclusions: [
      "Category research to SKU level",
      "Keyword and search-term research",
      "Titles, bullet points and descriptions",
      "Complete attributes and specifications",
      "Image guidance and formatting",
      "Competitive and pricing analysis",
      "Unit economics of every price",
      "Upload, quality check and go-live",
    ],
    plans: [
      {
        code: "STANDARD",
        name: "Standard",
        basis: "PER_SKU",
        billingCycle: "ONE_TIME",
        rates: [{ unitAmount: rupees(150) }],
      },
    ],
  },
  {
    serviceCode: "KEY_ACCOUNT_MGMT",
    name: "End-to-End Key Account Management (KAM)",
    description: "Recurring account management on each marketplace",
    turnaround: "Starts within 2 working days of the catalogue going live",
    inclusions: [
      "Inventory management",
      "Price management",
      "Competitive analysis",
      "Order processing",
      "Courier coordination",
      "Returns and claims",
      "Complaints management",
      "Listing protection",
      "Content management",
      "Keyword optimisation",
      "Reputation management",
      "Account health",
      "Advertising",
      "ROI and ACoS review",
      "Settlement reconciliation",
      "Performance reports",
    ],
    plans: [
      {
        code: "SUBSCRIPTION",
        name: "Subscription Model",
        description: "A fixed monthly fee per marketplace, independent of sales",
        basis: "PER_MARKETPLACE",
        billingCycle: "MONTHLY",
        termMonths: 12,
        rates: [{ unitAmount: rupees(16000) }],
      },
      {
        code: "COMMISSION",
        name: "Commission Model",
        description: "A commission on monthly GMV, per marketplace",
        basis: "GMV_COMMISSION",
        billingCycle: "MONTHLY",
        termMonths: 36,
        depositAmount: rupees(29000), // refundable, once per seller
        // Each slab runs until the next one starts
        slabs: [
          { minMonthlyGmv: 0, commissionBps: 1000 },
          { minMonthlyGmv: rupees(10 * LAKH), commissionBps: 800 },
          { minMonthlyGmv: rupees(50 * LAKH), commissionBps: 400 },
          // "Above ₹3 crore", so exactly ₹3 crore is still 4%
          { minMonthlyGmv: rupees(3 * CRORE) + 1, commissionBps: 200 },
        ],
      },
    ],
  },
];

const seedSegments = async (tx) => {
  const added = { segments: 0, marketplaces: 0 };
  const segmentIds = {};
  const marketplaceIds = [];

  for (const [segmentOrder, { code, name, marketplaces }] of SEGMENTS.entries()) {
    let segment = await tx.marketplaceSegment.findUnique({ where: { code } });
    if (!segment) {
      segment = await tx.marketplaceSegment.create({ data: { code, name, sortOrder: segmentOrder } });
      added.segments += 1;
    }
    segmentIds[code] = segment.id;

    for (const [sortOrder, item] of marketplaces.entries()) {
      const names = [item.name, ...(item.aliases ?? [])];
      const existing = await tx.marketplace.findFirst({
        where: {
          OR: [
            { code: item.code },
            ...names.map((value) => ({ name: { equals: value, mode: "insensitive" } })),
          ],
        },
      });

      if (existing) {
        marketplaceIds.push(existing.id);
      } else {
        const created = await tx.marketplace.create({
          data: {
            code: item.code,
            name: item.name,
            segmentId: segment.id,
            sortOrder,
          },
        });
        added.marketplaces += 1;
        marketplaceIds.push(created.id);
      }
    }
  }
  return { added, segmentIds, marketplaceIds };
};

const planData = ({ rates = [], slabs = [], ...plan }, sortOrder, segmentIds) => ({
  ...plan,
  sortOrder,
  rates: {
    create: rates.map(({ segment, ...rate }) => ({
      ...rate,
      segmentId: segment ? segmentIds[segment] : null,
    })),
  },
  commissionSlabs: { create: slabs },
});

const seedServices = async (tx, segmentIds, marketplaceIds) => {
  const group = await tx.serviceGroup.upsert({
    where: { name: GROUP.name },
    update: {},
    create: { ...GROUP, sortOrder: 1 },
  });
  let services = 0;
  for (const [sortOrder, { plans, ...service }] of SERVICES.entries()) {
    const existing = await tx.service.findUnique({ where: { serviceCode: service.serviceCode } });
    if (existing) continue;

    const name = DEPARTMENTS[service.serviceCode] ?? CATALOG_TEAM;
    const department = await tx.department.upsert({ where: { name }, update: {}, create: { name } });
    await tx.service.create({
      data: {
        ...service,
        sortOrder,
        groupId: group.id,
        departmentId: department.id,
        gstRateBps: GST_RATE_BPS,
        needsMarketplaces: true,
        marketplaces: { create: marketplaceIds.map((marketplaceId) => ({ marketplaceId })) },
        pricingPlans: { create: plans.map((plan, index) => planData(plan, index, segmentIds)) },
      },
    });
    services += 1;
  }
  return services;
};

async function main() {
  const added = await prisma.$transaction(
    async (tx) => {
      const result = await seedSegments(tx);
      const services = await seedServices(tx, result.segmentIds, result.marketplaceIds);
      return { ...result.added, services };
    },
    { timeout: 30_000 },
  );
  console.log("Catalogue seed added:", added);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
