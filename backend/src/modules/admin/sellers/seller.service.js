import crypto from "crypto";
import { prisma } from "../../../config/db.js";
import {
  buildInvitationUrl,
  hashToken,
  INVITATION_EXPIRY_HOURS,
} from "../../../services/user.service.js";
import sendInvitationEmail from "../../../services/email.service.js";
import { scopeFor } from "../../../core/scope.js";
import { calculatePrice } from "../master-data/services/services.pricing.js";

export const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

// OWN = sellers the user manages (account manager), DEPARTMENT = sellers converted
// from a lead assigned to someone in the user's department (leads have no department
// of their own). `access` is { user, scope } from requirePermission.
const sellerScope = ({ user, scope }) =>
  scopeFor(user, scope, {
    ownerField: "sellerProfile.managerId",
    departmentField: "sellerProfile.lead.assignedTo.departmentId",
  });

const hasFullScope = ({ user, scope }) => user.role === "ADMIN" || scope === "ALL";

const toDataUrl = (file) =>
  `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;

// Detail view: includes logo, lead and services
const sellerSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  accountStatus: true,
  emailVerifiedAt: true,
  createdAt: true,
  sellerProfile: {
    include: {
      lead: true,
      services: {
        include: {
          service: {
            select: {
              id: true,
              name: true,
              serviceCode: true,
              pricingModel: true,
              department: { select: { id: true, name: true } },
            },
          },
        },
      },
    },
  },
};

// List view: no logo (it is base64 text and would bloat the response)
const sellerListSelect = {
  id: true,
  name: true,
  email: true,
  accountStatus: true,
  createdAt: true,
  sellerProfile: {
    select: {
      businessName: true,
      sellerName: true,
      mobileNumber: true,
      city: true,
      spocName:true,
      spocMobileNumber:true,
      state: true,
      gstNumber: true,
      isContracted: true,
    },
  },
};

const presentSeller = (seller) => {
  if (seller?.sellerProfile?.combinedMonthlySales != null) {
    seller.sellerProfile.combinedMonthlySales = Number(seller.sellerProfile.combinedMonthlySales);
  }
  return seller;
};

const assertLeadAvailable = async (leadId, access) => {
  // Without ALL scope a seller must come from a lead assigned within the user's own department,
  // otherwise they could create sellers they can never see again.
  if (!leadId) {
    if (hasFullScope(access)) return;
    throw httpError(400, "Select the lead this seller is converted from.");
  }

  const lead = await prisma.lead.findUnique({
    where: { id: leadId },
select: {
      id: true,
      status: true,
      contactOutcome: true,
      assignedTo: { select: { departmentId: true } },
    },

  });
  if (!lead) throw httpError(400, "The selected client (lead) does not exist.");
  if (!hasFullScope(access) && lead.assignedTo?.departmentId !== access.user.departmentId) {
    throw httpError(400, "The selected client (lead) does not exist.");
  }
  if (lead.status === "LOST")
    throw httpError(400, "A lost lead cannot be converted to a seller.");
  if (lead.status !== "WON" || lead.contactOutcome !== "INTERESTED") {
    throw httpError(400, "Only Won leads can be converted to a seller.");
  }

  const linked = await prisma.sellerProfile.findUnique({
    where: { leadId },
    select: { id: true },
  });
  if (linked) throw httpError(409, "This lead is already linked to a seller.");
};

// Every selected service must exist in master data and be ACTIVE
const getServices = async (db, rows = []) => {
  if (!rows.length) return new Map();
  const found = await db.service.findMany({
    where: { id: { in: rows.map((row) => row.serviceId) } },
    include: { salesBands: true },
  });
  const byId = new Map(found.map((service) => [service.id, service]));

  for (const row of rows) {
    const svc = byId.get(row.serviceId);
    if (!svc)
      throw httpError(400, "One of the selected services does not exist.");
    if (svc.status !== "ACTIVE")
      throw httpError(400, `The service '${svc.name}' is inactive.`);
  }
  return byId;
};

const sellerServiceRows = (rows, servicesById, combinedMonthlySales, priorRows = []) => {
  const priorByService = new Map(priorRows.map((row) => [row.serviceId, row]));
  return rows.map((row) => {
    const service = servicesById.get(row.serviceId);
    let cost = row.cost == null ? null : Math.round(Number(row.cost) * 100);
    let quotePending = Boolean(row.quotePending);

    if (service.pricingModel === "SALES_BAND") {
      const result = calculatePrice(service, { salesAmount: combinedMonthlySales ?? undefined });
      cost = result.price;
      quotePending = result.needsQuote;
    } else if (quotePending) {
      cost = null;
    }

    if (cost == null && !quotePending) {
      throw httpError(400, `Enter the final price for '${service.name}' or mark it as quote pending.`);
    }

    const prior = priorByService.get(row.serviceId);
    return {
      serviceId: service.id,
      serviceName: service.name,
      cost,
      taxRate: service.taxRate,
      duration: row.duration || prior?.duration || null,
      noOfDays: row.noOfDays || prior?.noOfDays || null,
      selection: prior?.selection ?? undefined,
      quotePending,
    };
  });
};

const salesToPaise = (value) => value == null ? undefined : BigInt(Math.round(value * 100));

export const createSeller = async (data, logoFile, access) => {
  const { email, sellerName, services = [], leadId, combinedMonthlySales, ...profileFields } = data;
  if (combinedMonthlySales !== undefined && access.user.role !== "ADMIN") {
    throw httpError(403, "Only an Admin can enter combined monthly sales.");
  }

  await assertLeadAvailable(leadId, access);

  const businessLogoUrl = logoFile ? toDataUrl(logoFile) : undefined;
  const combinedSalesPaise = access.user.role === "ADMIN" ? salesToPaise(combinedMonthlySales) : undefined;

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(
    Date.now() + INVITATION_EXPIRY_HOURS * 60 * 60 * 1000,
  );

  const user = await prisma.$transaction(async (tx) => {
    const servicesById = await getServices(tx, services);
    const serviceRows = sellerServiceRows(services, servicesById, combinedSalesPaise);
    const created = await tx.user.create({
      data: {
        name: sellerName,
        email,
        role: "SELLER",
        accountStatus: "INVITED",
        sellerProfile: {
          create: {
            ...profileFields,
            sellerName,
            contactEmail: email,
            businessLogoUrl,
            leadId,
            ...(combinedSalesPaise !== undefined && { combinedMonthlySales: combinedSalesPaise }),
            ...(services.length && {
              services: { createMany: { data: serviceRows } },
            }),
          },
        },
      },
      select: { id: true, name: true, email: true, accountStatus: true },
    });

    await tx.emailVerificationToken.create({
      data: { userId: created.id, tokenHash: hashToken(rawToken), expiresAt },
    });

    if (leadId) {
      const lead = await tx.lead.findUnique({
        where: { id: leadId },
        select: { status: true, contactOutcome: true },
      });
      if (lead?.status !== "WON" || lead.contactOutcome !== "INTERESTED") {
        throw httpError(400, "Only Won leads can be converted to a seller.");
      }

      await tx.lead.update({
        where: { id: leadId },
        data: { status: "WON", convertedAt: new Date() },
      });
    }

    return created;
  });

  let invitationEmailSent = false;
  try {
    await sendInvitationEmail({
      email: user.email,
      name: user.name,
      invitationUrl: buildInvitationUrl(rawToken),
    });
    invitationEmailSent = true;
  } catch (err) {
    // Seller exists; admin can resend the invitation.
    console.error("Seller invitation email failed:", err.message);
  }

  return { user, invitationEmailSent };
};

const SEARCHABLE_PROFILE_FIELDS = [
  "businessName",
  "sellerName",
  "mobileNumber",
  "spocName",
  "spocMobileNumber",
  "city",
  "gstNumber",
];

export const listSellers = async ({ page, limit, search, status }, access) => {
  const where = {
    ...sellerScope(access),
    role: "SELLER",
    ...(status && { accountStatus: status }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        ...SEARCHABLE_PROFILE_FIELDS.map((field) => ({
          sellerProfile: { [field]: { contains: search, mode: "insensitive" } },
        })),
      ],
    }),
  };

  const [sellers, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: sellerListSelect,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    sellers,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

// Out-of-scope sellers return 404 so their existence doesn't leak.
export const getSellerById = async (id, access) => {
  const seller = await prisma.user.findFirst({
    // Scope goes last: its "match nothing" form is an id filter that must not be overwritten.
    where: { id, role: "SELLER", ...sellerScope(access) },
    select: sellerSelect,
  });

  if (!seller) throw httpError(404, "Seller not found.");
  return presentSeller(seller);
};

export const updateSeller = async (id, data, logoFile, access) => {
  const existing = await getSellerById(id, access);

  const { sellerName, services, combinedMonthlySales, ...profileFields } = data;
  if (combinedMonthlySales !== undefined && access.user.role !== "ADMIN") {
    throw httpError(403, "Only an Admin can enter combined monthly sales.");
  }
  if (services?.some((row) => row.quotePending || row.cost == null) && access.user.role !== "ADMIN") {
    throw httpError(403, "Only an Admin can set or resolve service quotes.");
  }
  if (services && access.user.role !== "ADMIN") {
    const previousById = new Map(existing.sellerProfile.services.map((row) => [row.serviceId, row]));
    const changesQuote = services.some((row) => {
      const previous = previousById.get(row.serviceId);
      return previous?.service?.pricingModel === "QUOTE" &&
        (row.quotePending !== previous.quotePending ||
          Math.round(Number(row.cost) * 100) !== previous.cost);
    });
    if (changesQuote) throw httpError(403, "Only an Admin can set or change a service quote.");
  }

  const businessLogoUrl = logoFile ? toDataUrl(logoFile) : undefined;
  const combinedSalesPaise = combinedMonthlySales === undefined
    ? existing.sellerProfile.combinedMonthlySales
    : access.user.role === "ADMIN"
      ? salesToPaise(combinedMonthlySales)
      : existing.sellerProfile.combinedMonthlySales;

  const updated = await prisma.$transaction(async (tx) => {
    const servicesById = await getServices(tx, services ?? []);
    const serviceRows = services
      ? sellerServiceRows(services, servicesById, combinedSalesPaise, existing.sellerProfile.services)
      : undefined;
    const updated = await tx.user.update({
      where: { id },
      data: {
        ...(sellerName && { name: sellerName }),
        sellerProfile: {
          update: {
            ...profileFields,
            ...(combinedMonthlySales !== undefined && { combinedMonthlySales: combinedSalesPaise ?? null }),
            ...(sellerName && { sellerName }),
            ...(businessLogoUrl && { businessLogoUrl }),
            ...(services && {
              services: {
                deleteMany: {},
                ...(services.length && { createMany: { data: serviceRows } }),
              },
            }),
          },
        },
      },
      select: sellerSelect,
    });

    if (services && serviceRows.length > 0 && !serviceRows.some((row) => row.quotePending)) {
      const onboarding = await tx.sellerOnboarding.findUnique({
        where: { sellerProfileId: existing.sellerProfile.id },
        select: { id: true, status: true },
      });
      if (onboarding?.status === "SERVICE_SELECTION") {
        const moved = await tx.sellerOnboarding.updateMany({
          where: { id: onboarding.id, status: "SERVICE_SELECTION" },
          data: { status: "AGREEMENT_PENDING", lastActivityAt: new Date() },
        });
        if (moved.count === 1) {
          await tx.onboardingEvent.create({
            data: {
              onboardingId: onboarding.id,
              fromStatus: "SERVICE_SELECTION",
              toStatus: "AGREEMENT_PENDING",
            },
          });
        }
      }
    }
    return updated;
  });
  return presentSeller(updated);
};

export const updateSellerStatus = async (id, accountStatus, access) => {
  const seller = await getSellerById(id, access);

  if (seller.accountStatus === "INVITED") {
    throw httpError(
      409,
      "The seller has not accepted the invitation yet. Resend the invitation instead.",
    );
  }

  if (seller.accountStatus === accountStatus) {
    throw httpError(409, `The seller is already ${accountStatus}.`);
  }

  return prisma.user.update({
    where: { id },
    data: { accountStatus },
    select: { id: true, accountStatus: true },
  });
};

// Only sellers who never accepted the invitation can be hard-deleted.
// Everyone else has history, so suspend them instead.
export const deleteSeller = async (id, access) => {
  const seller = await getSellerById(id, access);

  if (seller.accountStatus !== "INVITED") {
    throw httpError(
      409,
      "Only sellers who have not accepted the invitation can be deleted. Suspend the account instead.",
    );
  }

  await prisma.$transaction(async (tx) => {
    // Deleting the user cascades to the seller profile, its services and tokens
    await tx.user.delete({ where: { id } });

    // Put the source lead back in the pipeline
    if (seller.sellerProfile?.leadId) {
      await tx.lead.update({
        where: { id: seller.sellerProfile.leadId },
        data: {
          status: "CONTACTED",
          contactOutcome: "FOLLOW_UP_REQUIRED",
          convertedAt: null,
        },
      });
    }
  });
};
