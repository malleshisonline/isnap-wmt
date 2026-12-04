import { prisma } from "../../../../config/db.js";

export const createCategory = (data) => prisma.category.create({ data });

export const getAllCategories = () =>
  prisma.category.findMany({ orderBy: { name: "asc" } });

export const searchCategories = ({ search, status }) =>
  prisma.category.findMany({
    where: {
      name: { contains: search, mode: "insensitive" },
      ...(status ? { status } : {}),
    },
    orderBy: { name: "asc" },
  });

export const getCategoryById = (id) =>
  prisma.category.findUniqueOrThrow({ where: { id } });

export const updateCategory = (id, data) =>
  prisma.category.update({ where: { id }, data });

export const deactivateCategory = (id) =>
  prisma.category.update({
    where: { id },
    data: { status: "INACTIVE" },
    select: { id: true, status: true },
  });
