import { presentBill } from "../../seller/bills/billing.service.js";
import crypto from "crypto";
import { prisma } from "../../../config/db.js";
import {
  buildInvitationUrl,
  hashToken,
  INVITATION_EXPIRY_HOURS,
} from "../../../services/user.service.js";
import sendInvitationEmail from "../../../services/email.service.js";
import { scopeFor } from "../../../core/scope.js";
import { ORDER_DETAILS, presentOrder } from "../../seller/onboarding/service-order.details.js";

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

// Detail view: includes logo, lead and the seller's current service order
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
      serviceOrders: {
        where: { status: { in: ["CONFIRMED", "AGREED"] } },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: ORDER_DETAILS,
      },
      monthlyBills: { orderBy: { periodStart: "desc" } },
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
  if (!seller.sellerProfile) return seller;
  const { serviceOrders, monthlyBills = [], combinedMonthlySales, ...profile } = seller.sellerProfile;
  return {
    ...seller,
    sellerProfile: {
      ...profile,
      combinedMonthlySales: combinedMonthlySales == null ? null : Number(combinedMonthlySales),
      // Read-only here: only the seller chooses services, during onboarding
      serviceOrder: serviceOrders[0] ? presentOrder(serviceOrders[0]) : null,
      monthlyBills: monthlyBills.map((bill) => presentBill(bill)),
    },
  };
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

const salesToPaise = (value) => value == null ? undefined : BigInt(Math.round(value * 100));

export const createSeller = async (data, logoFile, access) => {
  const { email, sellerName, leadId, combinedMonthlySales, ...profileFields } = data;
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
  await getSellerById(id, access); // 404 when missing or out of scope

  const { sellerName, combinedMonthlySales, ...profileFields } = data;
  if (combinedMonthlySales !== undefined && access.user.role !== "ADMIN") {
    throw httpError(403, "Only an Admin can enter combined monthly sales.");
  }
  const businessLogoUrl = logoFile ? toDataUrl(logoFile) : undefined;

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(sellerName && { name: sellerName }),
      sellerProfile: {
        update: {
          ...profileFields,
          ...(combinedMonthlySales !== undefined && { combinedMonthlySales: salesToPaise(combinedMonthlySales) }),
          ...(sellerName && { sellerName }),
          ...(businessLogoUrl && { businessLogoUrl }),
        },
      },
    },
    select: sellerSelect,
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
    // Deleting the user cascades to the seller profile and tokens
    await tx.user.delete({ where: { id } });

    // Put the source lead back in the pipeline
    if (seller.sellerProfile?.leadId) {
      await tx.lead.update({
        where: { id: seller.sellerProfile.leadId },
        data: {
          status: "CONTACTED",
          contactOutcome: "FOLLOW_UP_REQUIRED",
          convertedAt: null,
          statusChangedAt: new Date(),
        },
      });
    }
  });
};
