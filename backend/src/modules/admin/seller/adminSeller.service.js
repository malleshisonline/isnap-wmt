import { prisma } from "../../../config/db.js";
import { sendSellerCredentials } from "../../../services/email/index.js";
import ApiError from "../../../utils/ApiError.js";
import { generatePassword } from "../../../utils/generatePassword.js";
import { hashPassword } from "../../../utils/password.js";

const sellerSelect = {
  id: true,
  sellerName: true,
  email: true,
  phone: true,
  status: true,
  mustChangePassword: true,
  businessName: true,
  gstNumber: true,
  businessLogoUrl: true,
  address: true,
  pincode: true,
  city: true,
  referredBy: true,
  state: { select: { id: true, name: true } },
  categories: { select: { id: true, name: true } },
  serviceAssignments: {
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      cost: true,
      duration: true,
      numberOfDays: true,
      teamName: true,
      service: { select: { id: true, name: true, code: true } },
    },
  },
  spocName: true,
  spocMobile: true,
  spocEmail: true,
  onboardingStatus: true,
  lead: {
    select: { id: true, customerName: true, status: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true },
  },
  createdAt: true,
  updatedAt: true,
};

const prepareServiceAssignments = async (tx, selections = []) => {
  if (selections.length === 0) return [];

  const serviceIds = selections.map(({ serviceId }) => serviceId);
  const services = await tx.service.findMany({
    where: { id: { in: serviceIds } },
    select: { id: true, cost: true, durationDays: true },
  });
  const serviceById = new Map(services.map((service) => [service.id, service]));

  if (serviceById.size !== serviceIds.length) {
    throw new ApiError(400, "One or more selected services do not exist");
  }

  return selections.map((selection) => {
    const service = serviceById.get(selection.serviceId);
    return {
      service: { connect: { id: selection.serviceId } },
      cost: selection.cost ?? service.cost,
      duration: selection.duration ?? null,
      numberOfDays: selection.numberOfDays ?? service.durationDays,
      teamName: selection.teamName ?? null,
    };
  });
};

const convertLeadToSeller = async (tx, leadId) => {
  const lead = await tx.lead.findUnique({
    where: { id: leadId },
    select: {
      id: true,
      status: true,
      seller: { select: { id: true } },
    },
  });

  if (!lead) throw new ApiError(404, "Lead not found");
  if (lead.status === "WON" || lead.status === "LOST" || lead.seller) {
    throw new ApiError(409, "This lead cannot be converted to a seller");
  }

  await tx.lead.update({
    where: { id: leadId },
    data: { status: "WON", convertedAt: new Date() },
  });
};

export const createSeller = async (data, createdById, businessLogoUrl) => {
  const { services = [], leadId, stateId, ...sellerData } = data;
  const temporaryPassword = generatePassword();
  const passwordHash = await hashPassword(temporaryPassword);

  const seller = await prisma.$transaction(async (tx) => {
    if (leadId) await convertLeadToSeller(tx, leadId);

    const assignments = await prepareServiceAssignments(tx, services);

    return tx.seller.create({
      data: {
        ...sellerData,
        passwordHash,
        mustChangePassword: true,
        businessLogoUrl: businessLogoUrl ?? null,
        state: { connect: { id: stateId } },
        createdBy: { connect: { id: createdById } },
        ...(leadId ? { lead: { connect: { id: leadId } } } : {}),
        ...(assignments.length
          ? { serviceAssignments: { create: assignments } }
          : {}),
      },
      select: sellerSelect,
    });
  });
  let credentialsSent = true;
  try {
    await sendSellerCredentials({
      email: seller.email,
      businessName: seller.businessName,
      password: temporaryPassword,
      services: seller.services,
    });
  } catch (err) {
    console.error("Credentials email failed:", err.message);
    credentialsSent = false;
  }
  return { seller, credentialsSent };
};

export const getAllSellers = () =>
  prisma.seller.findMany({
    orderBy: { createdAt: "desc" },
    select: sellerSelect,
  });

export const searchSellers = ({ search, status }) =>
  prisma.seller.findMany({
    where: {
      OR: ["sellerName", "businessName", "email", "phone"].map((field) => ({
        [field]: { contains: search, mode: "insensitive" },
      })),
      ...(status ? { status } : {}),
    },
    orderBy: { sellerName: "asc" },
    select: {
      id: true,
      sellerName: true,
      businessName: true,
      email: true,
      phone: true,
      status: true,
    },
  });

export const getSellerFormOptions = async () => {
  const [leads, states, services] = await Promise.all([
    prisma.lead.findMany({
      where: {
        status: { in: ["NEW", "CONTACTED", "FOLLOW_UP"] },
        seller: { is: null },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        customerName: true,
        businessName: true,
        phone: true,
        email: true,
        status: true,
      },
    }),
    prisma.state.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.service.findMany({
      where: { status: "ACTIVE" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        code: true,
        cost: true,
        durationDays: true,
      },
    }),
  ]);

  return { leads, states, services };
};

export const getSellerById = async (id) => {
  const seller = await prisma.seller.findUnique({
    where: { id },
    select: sellerSelect,
  });
  if (!seller) throw new ApiError(404, "Seller not found");
  return seller;
};

export const updateSeller = async (id, data, businessLogoUrl) => {
  const { services, leadId, stateId, removeBusinessLogo, ...sellerData } = data;

  return prisma.$transaction(async (tx) => {
    const currentSeller = await tx.seller.findUnique({
      where: { id },
      select: { leadId: true, businessLogoUrl: true },
    });
    if (!currentSeller) throw new ApiError(404, "Seller not found");

    if (leadId !== undefined && leadId !== currentSeller.leadId) {
      if (currentSeller.leadId) {
        throw new ApiError(
          409,
          "A seller's lead association cannot be changed",
        );
      }
      if (leadId) {
        await convertLeadToSeller(tx, leadId);
        sellerData.lead = { connect: { id: leadId } };
      } else {
        sellerData.lead = { disconnect: true };
      }
    }

    if (stateId !== undefined) {
      sellerData.state = { connect: { id: stateId } };
    }

    if (services !== undefined) {
      const assignments = await prepareServiceAssignments(tx, services);
      sellerData.serviceAssignments = {
        deleteMany: {},
        ...(assignments.length ? { create: assignments } : {}),
      };
    }

    if (businessLogoUrl) sellerData.businessLogoUrl = businessLogoUrl;
    else if (removeBusinessLogo) sellerData.businessLogoUrl = null;

    const seller = await tx.seller.update({
      where: { id },
      data: sellerData,
      select: sellerSelect,
    });

    return { seller, previousLogoUrl: currentSeller.businessLogoUrl };
  });
};

export const deleteSeller = async (id) =>
  prisma.$transaction(async (tx) => {
    const seller = await tx.seller.findUnique({
      where: { id },
      select: { id: true, businessLogoUrl: true },
    });
    if (!seller) throw new ApiError(404, "Seller not found");

    await tx.seller.delete({ where: { id } });
    return seller;
  });
