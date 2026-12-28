import crypto from "node:crypto";
import { prisma } from "../../../config/db.js"; // same import as your working task 2 service
import AppError from "../../../utils/ApiError.js";
import { REQUIRED_BUSINESS_FIELDS } from "./onboarding.validation.js";
import { calculatePrice } from "../../admin/master-data/services/services.pricing.js";
import { presentService } from "../../admin/master-data/services/services.service.js";

const CLOSED = ["COMPLETED", "CANCELLED"];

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
const SERVICES_EDITABLE = ["SERVICE_SELECTION", "AGREEMENT_PENDING"];

const SELLABLE = { status: "ACTIVE" };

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
    if (row.cost == null) continue;
    subtotal += row.cost;
    tax += Math.round((row.cost * Number(row.taxRate ?? 0)) / 100);
  }
  return { subtotal: subtotal / 100, tax: tax / 100, total: (subtotal + tax) / 100 };
}

export async function listServices(onboarding) {
  assertServicesStep(onboarding.status);

  const [services, selected] = await Promise.all([
    prisma.service.findMany({
      where: SELLABLE,
      orderBy: { name: "asc" },
      include: {
        priceTiers: { orderBy: { sortOrder: "asc" } },
        durations: { orderBy: { months: "asc" } },
        salesBands: { orderBy: { sortOrder: "asc" } },
        marketplaces: {
          include: {
            marketplace: { select: { id: true, name: true, type: true, logoUrl: true, status: true } },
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
  return services.map((service) => {
    const sellerView = presentService(service);
    delete sellerView.salesBands;
    const estimate = service.pricingModel === "SALES_BAND"
      ? calculatePrice(service, { salesAmount: onboarding.sellerProfile.combinedMonthlySales ?? undefined })
      : null;
    return {
      ...sellerView,
      selected: chosen.has(service.id),
      estimatedPrice: estimate?.price == null ? null : estimate.price / 100,
      needsQuote: service.pricingModel === "QUOTE" || Boolean(estimate?.needsQuote),
    };
  });
}

export async function saveServices(onboarding, selections) {
  const { status, sellerProfile } = onboarding;
  assertServicesStep(status);

  return prisma.$transaction(async (tx) => {
    const pricingProfile = await tx.sellerProfile.findUnique({
      where: { id: sellerProfile.id },
      select: { combinedMonthlySales: true },
    });
    if (!pricingProfile) throw new AppError(404, "Seller profile not found");

    const services = await tx.service.findMany({
      where: { id: { in: selections.map((selection) => selection.serviceId) }, ...SELLABLE },
      include: {
      priceTiers: true,
      durations: true,
      salesBands: true,
      marketplaces: { include: { marketplace: { select: { id: true, name: true, status: true } } } },
      },
    });
    if (services.length !== selections.length) {
      throw new AppError(400, "One or more services are not available");
    }

    const servicesById = new Map(services.map((service) => [service.id, service]));
    const rows = selections.map((selection) => {
      const service = servicesById.get(selection.serviceId);
      const activeMarketplaceIds = service.marketplaces
      .filter((link) => link.marketplace.status === "ACTIVE")
      .map((link) => link.marketplaceId);
      if (selection.marketplaceIds.some((id) => !activeMarketplaceIds.includes(id))) {
      throw new AppError(400, "A selected marketplace is not available for this service");
      }

      const result = calculatePrice(service, {
      tierId: selection.tierId,
      durationMonths: selection.durationMonths,
      marketplaceIds: selection.marketplaceIds,
      marketplaceNames: selection.marketplaceIds.map((id) =>
        service.marketplaces.find((link) => link.marketplaceId === id)?.marketplace.name,
      ),
      productCount: selection.productCount,
      imageCreation: selection.imageCreation,
      salesAmount: pricingProfile.combinedMonthlySales ?? undefined,
      });
      const duration = service.durations.find((item) => item.months === selection.durationMonths) ??
      service.durations.find((item) => item.isDefault);

      return {
      sellerProfileId: sellerProfile.id,
      serviceId: service.id,
      serviceName: service.name,
      cost: result.price,
      taxRate: service.taxRate,
      duration: duration?.label ?? null,
      noOfDays: null,
      quotePending: result.needsQuote,
      selection: {
        tierId: selection.tierId ?? null,
        durationMonths: selection.durationMonths ?? null,
        marketplaceIds: selection.marketplaceIds,
        marketplaceNames: selection.marketplaceIds.map((id) =>
          service.marketplaces.find((link) => link.marketplaceId === id)?.marketplace.name,
        ),
        productCount: selection.productCount ?? null,
        imageCreation: selection.imageCreation,
      },
      };
    });
    const quotePending = rows.some((row) => row.quotePending);
    const nextStatus = quotePending ? "SERVICE_SELECTION" : "AGREEMENT_PENDING";
    const { count } = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status },
      data: { status: nextStatus, lastActivityAt: new Date() },
    });
    if (count !== 1) throw new AppError(409, "Status changed. Refresh and try again");

    await voidAgreement(tx, onboarding.id);
    await tx.sellerService.deleteMany({ where: { sellerProfileId: sellerProfile.id } });
    await tx.sellerService.createMany({ data: rows });

    if (status !== nextStatus) {
      await tx.onboardingEvent.create({
        data: { onboardingId: onboarding.id, fromStatus: status, toStatus: nextStatus },
      });
    }

    return {
      status: nextStatus,
      quotePending,
      services: rows,
      ...totals(rows),
    };
  });
}
