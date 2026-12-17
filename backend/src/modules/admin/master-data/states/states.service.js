import { prisma } from "../../../../config/db.js";

export const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const stateSelect = {
  id: true,
  name: true,
  status: true,
  createdAt: true,
  updatedAt: true,
};

// Postgres unique is case-sensitive, so "Kerala" and "kerala" would both pass.
// This check makes the name unique regardless of case.
const assertNameAvailable = async (name, excludeId) => {
  const existing = await prisma.state.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(excludeId && { id: { not: excludeId } }),
    },
    select: { id: true },
  });
  if (existing) throw httpError(409, "A state with this name already exists.");
};

// SellerProfile.state stores the state name as text, so this counts by name
const countSellersInState = (name) =>
  prisma.sellerProfile.count({
    where: { state: { equals: name, mode: "insensitive" } },
  });

export const createState = async (data) => {
  await assertNameAvailable(data.name);
  return prisma.state.create({ data, select: stateSelect });
};

export const listStates = async ({ page, limit, search, status }) => {
  const where = {
    ...(status && { status }),
    ...(search && { name: { contains: search, mode: "insensitive" } }),
  };

  const [states, total] = await prisma.$transaction([
    prisma.state.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (page - 1) * limit,
      take: limit,
      select: stateSelect,
    }),
    prisma.state.count({ where }),
  ]);

  return {
    states,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

// Dropdown for forms: active states only, no pagination
export const listStateOptions = () =>
  prisma.state.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

export const getStateById = async (id) => {
  const state = await prisma.state.findUnique({
    where: { id },
    select: stateSelect,
  });

  if (!state) throw httpError(404, "State not found.");
  return state;
};

export const updateState = async (id, { name, status }) => {
  const state = await getStateById(id);
  const updatedName = name ?? state.name;
  const nameChanged = state.name !== updatedName;
  const statusChanged = status !== undefined && state.status !== status;

  if (!nameChanged && !statusChanged) return state;
  if (nameChanged) await assertNameAvailable(updatedName, id);

  const updateData = {
    ...(nameChanged && { name: updatedName }),
    ...(statusChanged && { status }),
  };
  const updates = [
    prisma.state.update({
      where: { id },
      data: updateData,
      select: stateSelect,
    }),
  ];

  if (nameChanged) {
    updates.push(prisma.sellerProfile.updateMany({
      where: { state: state.name },
      data: { state: updatedName },
    }));
  }

  const [updated] = await prisma.$transaction(updates);
  return updated;
};

export const updateStateStatus = async (id, status) => {
  const state = await getStateById(id);

  if (state.status === status) {
    throw httpError(409, `The state is already ${status}.`);
  }

  return prisma.state.update({
    where: { id },
    data: { status },
    select: { id: true, status: true },
  });
};

// A state that sellers are registered in cannot be deleted, deactivate it instead
export const deleteState = async (id) => {
  const state = await getStateById(id);

  const inUse = await countSellersInState(state.name);
  if (inUse > 0) {
    throw httpError(
      409,
      `This state is used by ${inUse} seller(s) and cannot be deleted. Deactivate it instead.`,
    );
  }

  await prisma.state.delete({ where: { id } });
};