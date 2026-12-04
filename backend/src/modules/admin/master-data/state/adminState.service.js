import { prisma } from "../../../../config/db.js";

export const createState = (data) => prisma.state.create({ data });

export const getAllStates = () =>
  prisma.state.findMany({ orderBy: { name: "asc" } });

export const searchStates = ({ search, status }) =>
  prisma.state.findMany({
    where: {
      name: { contains: search, mode: "insensitive" },
      ...(status ? { status } : {}),
    },
    orderBy: { name: "asc" },
  });

export const getStateById = (id) => prisma.state.findUniqueOrThrow({
  where: { id },
});

export const updateState = (id, data) =>
  prisma.state.update({ where: { id }, data });

export const deactivateState = (id) =>
  prisma.state.update({
    where: { id },
    data: { status: "INACTIVE" },
    select: { id: true, status: true },
  });
