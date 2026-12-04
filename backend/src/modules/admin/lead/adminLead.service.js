import { prisma } from "../../../config/db.js";

export const leadCreation = async (data, createdById) =>
  //check the email already exist
  prisma.lead.create({
    data: {
      ...data,
      createdById,
    },
  });

export const getAllLeads = async () =>
  prisma.lead.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: {
        select: { id: true, name: true, email: true },
      },
    },
  });

export const searchLeads = ({ search, status }) =>
  prisma.lead.findMany({
    where: {
      OR: ["customerName", "businessName", "email", "phone"].map((field) => ({
        [field]: { contains: search, mode: "insensitive" },
      })),
      ...(status ? { status } : {}),
    },
    orderBy: { customerName: "asc" },
    select: {
      id: true,
      customerName: true,
      businessName: true,
      email: true,
      phone: true,
      status: true,
      followUpAt: true,
    },
  });

export const updateLead = async (id, data) =>
  prisma.lead.update({
    where: { id },
    data,
  });

export const deleteLead = async (id) =>
  prisma.lead.delete({
    where: { id },
    select: { id: true },
  });