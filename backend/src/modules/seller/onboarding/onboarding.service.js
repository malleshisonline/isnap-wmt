import crypto from "node:crypto";
import { prisma } from "../../../config/db.js"; // same import as your working task 2 service
import AppError from "../../../utils/ApiError.js";
import { REQUIRED_BUSINESS_FIELDS } from "./onboarding.validation.js";
import { priceSelection, summarise } from "./service-order.pricing.js";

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
        include: { sellerProfile: { include: { user: { select: { email: true } } } } },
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
const SERVICES_EDITABLE = ["SERVICE_SELECTION", "AGREEMENT_PENDING"];

function assertServicesStep(status) {
  if (!SERVICES_EDITABLE.includes(status)) {
    throw new AppError(409, "Services cannot be selected at this step");
  }
}

// A service can be chosen once it is active, has a GST rate and has an active pricing plan
const CHOOSABLE = {
  status: "ACTIVE",
  gstRateBps: { not: null },
  pricingPlans: { some: { status: "ACTIVE" } },
};

// Groups a service's marketplaces under their segment, in display order
function groupBySegment(links) {
  const segments = new Map();
  for (const { marketplace } of links) {
    const { segment, ...details } = marketplace;
    if (!segments.has(segment.id)) segments.set(segment.id, { ...segment, marketplaces: [] });
    segments.get(segment.id).marketplaces.push(details);
  }
  return [...segments.values()]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ sortOrder, ...segment }) => segment);
}

// One rate per offered segment, so the frontend never has to apply the default-rate rule itself
function ratesFor(plan, segments, needsMarketplaces) {
  const defaultRate = plan.rates.find((rate) => rate.segmentId === null);
  const view = (segmentId, rate) => ({
    segmentId,
    unitAmount: rate.unitAmount,
    turnaround: rate.turnaround,
  });

  if (!needsMarketplaces) return defaultRate ? [view(null, defaultRate)] : [];
  return segments.flatMap(({ id }) => {
    const rate = plan.rates.find((item) => item.segmentId === id) ?? defaultRate;
    return rate ? [view(id, rate)] : [];
  });
}

// Everything the seller can choose from. Money is in paise, before GST.
export async function listServices(onboarding) {
  assertServicesStep(onboarding.status);

  const bySort = [{ sortOrder: "asc" }, { name: "asc" }];
  const groups = await prisma.serviceGroup.findMany({
    where: { status: "ACTIVE", services: { some: CHOOSABLE } },
    orderBy: bySort,
    select: {
      id: true,
      name: true,
      description: true,
      services: {
        where: CHOOSABLE,
        orderBy: bySort,
        select: {
          id: true,
          serviceCode: true,
          name: true,
          description: true,
          inclusions: true,
          turnaround: true,
          gstRateBps: true,
          needsMarketplaces: true,
          marketplaces: {
            where: { marketplace: { status: "ACTIVE", segment: { status: "ACTIVE" } } },
            orderBy: [{ marketplace: { sortOrder: "asc" } }, { marketplace: { name: "asc" } }],
            select: {
              marketplace: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                  logoUrl: true,
                  segment: { select: { id: true, code: true, name: true, sortOrder: true } },
                },
              },
            },
          },
          pricingPlans: {
            where: { status: "ACTIVE" },
            orderBy: bySort,
            select: {
              id: true,
              code: true,
              name: true,
              description: true,
              basis: true,
              billingCycle: true,
              termMonths: true,
              depositAmount: true,
              rates: { select: { segmentId: true, unitAmount: true, turnaround: true } },
              commissionSlabs: {
                orderBy: { minMonthlyGmv: "asc" },
                select: { minMonthlyGmv: true, commissionBps: true },
              },
            },
          },
        },
      },
    },
  });

  return {
    groups: groups.map((group) => ({
      ...group,
      services: group.services.map(({ marketplaces, pricingPlans, ...service }) => {
        const segments = groupBySegment(marketplaces);
        return {
          ...service,
          segments,
          pricingPlans: pricingPlans.map((plan) => ({
            ...plan,
            rates: ratesFor(plan, segments, service.needsMarketplaces),
            // BigInt cannot be sent as JSON
            commissionSlabs: plan.commissionSlabs.map((slab) => ({
              ...slab,
              minMonthlyGmv: Number(slab.minMonthlyGmv),
            })),
          })),
        };
      }),
    })),
  };
}

const PLAN_DETAILS = {
  where: { status: "ACTIVE" },
  include: { rates: true, commissionSlabs: { orderBy: { minMonthlyGmv: "asc" } } },
};

// Checks one selection against the live catalogue and prices it
function priceItem(selection, service) {
  const plan = service.pricingPlans.find((item) => item.id === selection.pricingPlanId);
  if (!plan) throw new AppError(400, `${service.name}: choose a valid pricing plan.`);

  const offered = new Map(service.marketplaces.map(({ marketplace }) => [marketplace.id, marketplace]));
  const marketplaces = selection.marketplaces.map(({ marketplaceId, skuCount }) => {
    const marketplace = offered.get(marketplaceId);
    if (!marketplace) throw new AppError(400, `${service.name}: a selected marketplace is not available.`);
    return { ...marketplace, skuCount };
  });

  return {
    serviceId: service.id,
    planId: plan.id,
    serviceName: service.name,
    planName: plan.name,
    termMonths: plan.termMonths,
    marketplaces,
    ...priceSelection(service, plan, marketplaces),
  };
}

// Freezes the names, prices and slabs, so later catalogue changes never affect this order
async function saveOrderItem(tx, orderId, { marketplaces, charges, commissionSlabs, ...item }) {
  const saved = await tx.serviceOrderItem.create({
    data: {
      ...item,
      orderId,
      marketplaces: {
        create: marketplaces.map(({ id, skuCount }) => ({ marketplaceId: id, skuCount: skuCount ?? null })),
      },
      commissionSlabs: { create: commissionSlabs },
    },
    include: { marketplaces: { select: { id: true, marketplaceId: true } } },
  });

  const rowIds = new Map(saved.marketplaces.map((row) => [row.marketplaceId, row.id]));
  await tx.serviceOrderCharge.createMany({
    data: charges.map(({ marketplaceId, ...line }, sortOrder) => ({
      ...line,
      sortOrder,
      orderItemId: saved.id,
      orderItemMarketplaceId: marketplaceId ? rowIds.get(marketplaceId) : null,
    })),
  });
}

// BigInt cannot be sent as JSON
const presentItem = (item) => ({
  serviceId: item.serviceId,
  serviceName: item.serviceName,
  pricingPlanId: item.planId,
  planName: item.planName,
  termMonths: item.termMonths,
  marketplaces: item.marketplaces.map(({ id, name, skuCount }) => ({
    marketplaceId: id,
    name,
    skuCount: skuCount ?? null,
  })),
  charges: item.charges.map((line) => ({
    ...line,
    amount: Number(line.amount),
    gstAmount: Number(line.gstAmount),
  })),
  commissionSlabs: item.commissionSlabs.map((slab) => ({
    ...slab,
    minMonthlyGmv: Number(slab.minMonthlyGmv),
  })),
});

// Replaces the seller's whole selection. Prices always come from the database, never the request.
export async function saveServices(onboarding, selections) {
  const { status, sellerProfile } = onboarding;
  assertServicesStep(status);
  const nextStatus = "AGREEMENT_PENDING";

  return prisma.$transaction(async (tx) => {
    // Also locks the row, so two saves for the same seller cannot overlap
    const { count } = await tx.sellerOnboarding.updateMany({
      where: { id: onboarding.id, status },
      data: { status: nextStatus, lastActivityAt: new Date() },
    });
    if (count !== 1) throw new AppError(409, "Status changed. Refresh and try again");

    const services = await tx.service.findMany({
      where: {
        id: { in: selections.map((selection) => selection.serviceId) },
        group: { status: "ACTIVE" },
        ...CHOOSABLE,
      },
      include: {
        pricingPlans: PLAN_DETAILS,
        marketplaces: {
          where: { marketplace: { status: "ACTIVE", segment: { status: "ACTIVE" } } },
          select: { marketplace: { select: { id: true, name: true, segmentId: true } } },
        },
      },
    });
    const servicesById = new Map(services.map((service) => [service.id, service]));
    const items = selections.map((selection) => {
      const service = servicesById.get(selection.serviceId);
      if (!service) throw new AppError(400, "One or more services are not available");
      return priceItem(selection, service);
    });

    // The old agreement no longer matches the selection
    await voidAgreement(tx, onboarding.id);

    const confirmed = { status: "CONFIRMED", confirmedAt: new Date() };
    const open = await tx.serviceOrder.findFirst({
      where: { sellerProfileId: sellerProfile.id, status: { in: ["DRAFT", "CONFIRMED"] } },
      select: { id: true },
    });
    const order = open
      ? await tx.serviceOrder.update({
          where: { id: open.id },
          data: { ...confirmed, items: { deleteMany: {} } },
        })
      : await tx.serviceOrder.create({ data: { ...confirmed, sellerProfileId: sellerProfile.id } });

    for (const item of items) await saveOrderItem(tx, order.id, item);

    if (status !== nextStatus) {
      await tx.onboardingEvent.create({
        data: { onboardingId: onboarding.id, fromStatus: status, toStatus: nextStatus },
      });
    }

    return {
      status: nextStatus,
      orderId: order.id,
      items: items.map(presentItem),
      summary: summarise(items),
    };
  }, { timeout: 15_000 });
}
