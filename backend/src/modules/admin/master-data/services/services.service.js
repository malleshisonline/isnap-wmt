import { prisma } from "../../../../config/db.js";

export const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const serviceSelect = {
  id: true,
  name: true,
  serviceCode: true,
  description: true,
  defaultCost: true,
  defaultDuration: true,
  defaultDays: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  department: { select: { id: true, name: true } },
};

const assertDepartmentExists = async (departmentId) => {
  if (!departmentId) return;
  const department = await prisma.department.findUnique({
    where: { id: departmentId },
    select: { id: true },
  });
  if (!department) throw httpError(400, "The selected department does not exist.");
};

export const createService = async (data) => {
  await assertDepartmentExists(data.departmentId);

  return prisma.service.create({ data, select: serviceSelect });
};

export const listServices = async ({ page, limit, search, status, departmentId }) => {
  const where = {
    ...(status && { status }),
    ...(departmentId && { departmentId }),
    ...(search && {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { serviceCode: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        { department: { name: { contains: search, mode: "insensitive" } } },
      ],
    }),
  };

  const [services, total] = await prisma.$transaction([
    prisma.service.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: serviceSelect,
    }),
    prisma.service.count({ where }),
  ]);

  return {
    services,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
};

// Dropdown for the Create Seller screen: active services only, no pagination
export const listServiceOptions = () =>
  prisma.service.findMany({
    where: { status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      serviceCode: true,
      defaultCost: true,
      defaultDuration: true,
      defaultDays: true,
      department: { select: { id: true, name: true } },
    },
  });

export const getServiceById = async (id) => {
  const service = await prisma.service.findUnique({
    where: { id },
    select: serviceSelect,
  });

  if (!service) throw httpError(404, "Service not found.");
  return service;
};

export const updateService = async (id, data) => {
  await getServiceById(id);
  await assertDepartmentExists(data.departmentId);

  return prisma.service.update({
    where: { id },
    data,
    select: serviceSelect,
  });
};

export const updateServiceStatus = async (id, status) => {
  const service = await getServiceById(id);

  if (service.status === status) {
    throw httpError(409, `The service is already ${status}.`);
  }

  return prisma.service.update({
    where: { id },
    data: { status },
    select: { id: true, status: true },
  });
};

// A service that sellers have bought cannot be deleted, deactivate it instead
export const deleteService = async (id) => {
  await getServiceById(id);

  const inUse = await prisma.sellerService.count({ where: { serviceId: id } });
  if (inUse > 0) {
    throw httpError(
      409,
      `This service is used by ${inUse} seller(s) and cannot be deleted. Deactivate it instead.`,
    );
  }

  await prisma.service.delete({ where: { id } });
};
