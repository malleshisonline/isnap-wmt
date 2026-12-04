import { prisma } from "../../../../config/db.js";

export const createService = (data) => prisma.service.create({ data });

export const getAllServices = () =>
  prisma.service.findMany({ orderBy: { name: "asc" } });

export const searchServices = ({ search, status }) =>
  prisma.service.findMany({
    where: {
      OR: ["name", "code"].map((field) => ({
        [field]: { contains: search, mode: "insensitive" },
      })),
      ...(status ? { status } : {}),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      cost: true,
      durationDays: true,
    },
  });

export const getServiceById = (id) =>
  prisma.service.findUniqueOrThrow({ where: { id } });

export const updateService = (id, data) =>
  prisma.service.update({ where: { id }, data });

export const deactivateService = (id) =>
  prisma.service.update({
    where: { id },
    data: { status: "INACTIVE" },
    select: { id: true, status: true },
  });
