import crypto from "node:crypto";
import { prisma } from "../../../config/db.js"; // same import as your working task 2 service
import AppError from "../../../utils/ApiError.js";
import { REQUIRED_BUSINESS_FIELDS } from "./onboarding.validation.js";
import { startingPrice } from "../../admin/master-data/services/services.pricing.js";

const CLOSED = ["COMPLETED", "CANCELLED"];
const AGREEMENT_STEPS = ["AGREEMENT_PENDING", "PAYMENT_PENDING"];

const voidAgreement = (tx, onboardingId) =>
  tx.agreement.updateMany({
    where: { activeKey: onboardingId },
    data: { status: "VOID", activeKey: null },
  });

const INVALID = "This link is invalid or has expired. Request a new one.";
const withOnboarding = { sellerProfile: { include: { onboarding: true } } };

export async function exchangeToken(token) {
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");

  return prisma.$transaction(async (tx) => {
    // Only one request can use a token
    const { count } = await tx.emailVerificationToken.updateMany({
      where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
      data: { usedAt: new Date() },
    });
    if (count !== 1) throw new AppError(400, INVALID);

    const { user } = await tx.emailVerificationToken.findUnique({
      where: { tokenHash },
      include: { user: { include: withOnboarding } },
    });

    const onboarding = user.sellerProfile?.onboarding;
    if (!onboarding || CLOSED.includes(onboarding.status)) throw new AppError(400, INVALID);

    if (!user.emailVerifiedAt) {
      await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    }

    const first = onboarding.status === "INVITED";
    const status = first ? "BUSINESS_INFO" : onboarding.status;

    await tx.sellerOnboarding.update({
      where: { id: onboarding.id },
      data: {
        status,
        lastActivityAt: new Date(),
        ...(first && { events: { create: { fromStatus: "INVITED", toStatus: status } } }),
      },
    });

    return { onboardingId: onboarding.id, status };
  });
}

export async function requestNewLink(email) {
  const user = await prisma.user.findUnique({ where: { email }, include: withOnboarding });
  const onboarding = user?.sellerProfile?.onboarding;
  if (!onboarding || CLOSED.includes(onboarding.status)) return;

  const pending = await prisma.emailOutbox.findFirst({
    where: { to: user.email, template: "SELLER_INVITE", sentAt: null, attempts: { lt: 5 } },
  });
  if (pending) return;

  await prisma.emailOutbox.create({
    data: { to: user.email, template: "SELLER_INVITE", data: { userId: user.id } },
  });
}

export async function requireOnboarding(req, res, next) {
  try {
    const id = req.session?.onboardingId;
    const onboarding =
      id &&
      (await prisma.sellerOnboarding.findUnique({
        where: { id },
        include: { sellerProfile: true },
      }));
    if (!onboarding || CLOSED.includes(onboarding.status)) {
      return res.status(401).json({ message: "Onboarding session expired" });
    }
    req.onboarding = onboarding;
    next();
  } catch (err) {
    next(err);
  }
}

// ---- Task 4: business info ----
const BUSINESS_EDITABLE = ["BUSINESS_INFO", "SERVICE_SELECTION"];

export async function saveBusiness(onboarding, { submit, ...fields }) {
  const { status, sellerProfile } = onboarding;
  if (!BUSINESS_EDITABLE.includes(status)) {
    throw new AppError(409, "Business details cannot be changed at this step");
  }

  const merged = { ...sellerProfile, ...fields };

  // After the first submit, required fields must stay filled
  if (submit || status !== "BUSINESS_INFO") {
    const missing = REQUIRED_BUSINESS_FIELDS.filter((key) => !merged[key]);
    if (missing.length) throw new AppError(400, `Missing fields: ${missing.join(", ")}`);
  }

  if (merged.gstNumber && merged.panNumber && merged.gstNumber.slice(2, 12) !== merged.panNumber) {
    throw new AppError(400, "PAN does not match the GSTIN");
  }

  if (fields.state) {
    const state = await prisma.state.findFirst({
      where: { name: { equals: fields.state, mode: "insensitive" }, status: "ACTIVE" },
    });
    if (!state) throw new AppError(400, "Select a valid state");
    fields.state = state.name;
  }

  const next = submit && status === "BUSINESS_INFO" ? "SERVICE_SELECTION" : status;

  try {
    return await prisma.$transaction(async (tx) => {
      // Fails if another request already moved the status
      const { count } = await tx.sellerOnboarding.updateMany({
        where: { id: onboarding.id, status },
        data: { status: next, lastActivityAt: new Date() },
      });
      if (count !== 1) throw new AppError(409, "Status changed. Refresh and try again");

      const profile = await tx.sellerProfile.update({
        where: { id: sellerProfile.id },
        data: fields,
      });

      if (next !== status) {
        await tx.onboardingEvent.create({
          data: { onboardingId: onboarding.id, fromStatus: status, toStatus: next },
        });
      }
      return { status: next, profile };
    });
  } catch (err) {
    if (err.code === "P2002") throw new AppError(409, "This GSTIN is already registered");
    throw err;
  }
}

// ---- Task 5: service selection ----
// Task 6 must also void any agreement when services change
const SERVICES_EDITABLE = ["SERVICE_SELECTION",  ...AGREEMENT_STEPS];

// Only services that can be priced and scheduled
const SELLABLE = {
  status: "ACTIVE",
  defaultCost: { not: null },
  defaultDuration: { not: null },
  defaultDays: { not: null },
};

function assertServicesStep(status) {
  if (!SERVICES_EDITABLE.includes(status)) {
    throw new AppError(409, "Services cannot be selected at this step");
  }
}

// Add in paise to avoid decimal rounding errors
function totals(rows) {
  let subtotal = 0;
  let tax = 0;
  for (const row of rows) {
    const paise = Math.round(Number(row.cost) * 100);
    subtotal += paise;
    tax += Math.round((paise * Number(row.taxRate ?? 0)) / 100);
  }
  return { subtotal: subtotal / 100, tax: tax / 100, total: (subtotal + tax) / 100 };
}

export async function listServices(onboarding) {
  assertServicesStep(onboarding.status);

  const [groups, selected] = await Promise.all([
    prisma.serviceGroup.findMany({
      where: {
        status: "ACTIVE",
        services: { some: { status: "ACTIVE" } },
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        sortOrder: true,
        services: {
          where: { status: "ACTIVE" },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true,
            name: true,
            serviceCode: true,
            description: true,
            status: true,
            sortOrder: true,
            department: { select: { id: true, name: true } },
            pricingModel: true,
            fromPrice: true,
            needsMarketplaces: true,
            conditions: true,
            taxRate: true,
            billingType: true,
            unitName: true,
            defaultRatePerUnit: true,
            sacCode: true,
            marketplaces: {
              where: { marketplace: { status: "ACTIVE" } },
              orderBy: { marketplace: { sortOrder: "asc" } },
              select: {
                marketplace: {
                  select: {
                    id: true,
                    name: true,
                    code: true,
                    type: true,
                    logoUrl: true,
                    sortOrder: true,
                  },
                },
              },
            },
            priceTiers: {
              orderBy: [{ sortOrder: "asc" }, { minProducts: "asc" }],
              select: {
                id: true,
                label: true,
                minProducts: true,
                maxProducts: true,
                basePrice: true,
                extraMarketplacePrice: true,
                isCustomQuote: true,
                sortOrder: true,
              },
            },
            durations: {
              orderBy: { months: "asc" },
              select: {
                id: true,
                months: true,
                label: true,
                priceFactor: true,
                isDefault: true,
              },
            },
          },
        },
      },
    }),
    prisma.sellerService.findMany({
      where: { sellerProfileId: onboarding.sellerProfile.id },
      select: { serviceId: true },
    }),
  ]);

  const chosen = new Set(selected.map((row) => row.serviceId));
  return groups.map((group) => ({
    ...group,
    services: group.services.map((service) => ({
      ...service,
      fromPrice: service.fromPrice == null ? null : service.fromPrice / 100,
      startingPrice: startingPrice(service),
      selected: chosen.has(service.id),
      marketplaces: service.marketplaces.map((row) => row.marketplace),
      priceTiers: service.priceTiers.map((tier) => ({
        ...tier,
        basePrice: tier.basePrice == null ? null : tier.basePrice / 100,
        extraMarketplacePrice: tier.extraMarketplacePrice / 100,
      })),
      durations: service.durations.map((duration) => ({
        ...duration,
        priceFactor: duration.priceFactor / 1000,
      })),
    })),
  }));
}

export async function saveServices(onboarding, serviceIds) {
  const { status, sellerProfile } = onboarding;
  assertServicesStep(status);

  return prisma.$transaction(async (tx) => {
    const { count } = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status },
      data: { status: "AGREEMENT_PENDING", lastActivityAt: new Date() },
    });
    if (count !== 1) throw new AppError(409, "Status changed. Refresh and try again");

    const services = await tx.service.findMany({
      where: { id: { in: serviceIds }, ...SELLABLE },
    });
    if (services.length !== serviceIds.length) {
      throw new AppError(400, "One or more services are not available");
    }

    // Price and timeline always come from the database
    const rows = services.map((s) => ({
      sellerProfileId: sellerProfile.id,
      serviceId: s.id,
      serviceName: s.name,
      cost: s.defaultCost,
      taxRate: s.taxRate,
      duration: s.defaultDuration,
      noOfDays: s.defaultDays,
    }));

    await voidAgreement(tx, onboarding.id);
    await tx.sellerService.deleteMany({ where: { sellerProfileId: sellerProfile.id } });
    await tx.sellerService.createMany({ data: rows });

    if (status !== "AGREEMENT_PENDING") {
      await tx.onboardingEvent.create({
        data: { onboardingId: onboarding.id, fromStatus: status, toStatus: "AGREEMENT_PENDING" },
      });
    }

    return { status: "AGREEMENT_PENDING", services: rows, ...totals(rows) };
  });
}
