// What a logged-in seller sees of the work on the services they bought.
// Who does the work, rejections, comments, instructions and cancelled tasks stay internal.
import { prisma } from "../../../config/db.js";
import ApiError from "../../../utils/ApiError.js";
import { PURCHASED } from "../../admin/service-delivery/purchased-services.service.js";
import { toBillingDay } from "../bills/bill.dates.js";

const VISIBLE = { status: { not: "CANCELLED" } };

export const SELLER_STATUSES = ["NEW", "IN_PROGRESS", "DELAYED", "COMPLETED"];

// Maps a task's status to what the seller sees. withSellerStatus() is the same rule as a query.
const toSellerStatus = (status, isLate) => {
  if (status === "COMPLETED") return "COMPLETED";
  if (isLate) return "DELAYED";
  return status === "IN_PROGRESS" ? "IN_PROGRESS" : "NEW";
};

const withSellerStatus = (status, today) => ({
  COMPLETED: { status: "COMPLETED" },
  DELAYED: { status: { notIn: ["COMPLETED", "CANCELLED"] }, dueDate: { lt: today } },
  IN_PROGRESS: { status: "IN_PROGRESS", dueDate: { gte: today } },
  NEW: { status: { notIn: ["COMPLETED", "CANCELLED", "IN_PROGRESS"] }, dueDate: { gte: today } },
})[status] ?? {};

const marketplaceSelect = { select: { name: true, logoUrl: true } };

// The seller is part of the query, so another seller's service is simply not found
const ownItems = (userId) => ({ AND: [PURCHASED, { order: { sellerProfile: { userId } } }] });

const summaries = async (deliveryIds) => {
  const today = toBillingDay(new Date());
  const count = (dueDate) => prisma.task.groupBy({
    by: ["deliveryId", "status"],
    where: { deliveryId: { in: deliveryIds }, dueDate, ...VISIBLE },
    _count: true,
    _sum: { progress: true },
  });
  const [late, onTime] = await Promise.all([count({ lt: today }), count({ gte: today })]);

  const result = {};
  const add = (rows, isLate) => {
    for (const row of rows) {
      const entry = (result[row.deliveryId] ??= { total: 0, points: 0, counts: { NEW: 0, IN_PROGRESS: 0, DELAYED: 0, COMPLETED: 0 } });
      entry.total += row._count;
      entry.points += row._sum.progress ?? 0;
      entry.counts[toSellerStatus(row.status, isLate)] += row._count;
    }
  };
  add(late, true);
  add(onTime, false);
  return result;
};

export async function listServices(userId) {
  const items = await prisma.serviceOrderItem.findMany({
    where: ownItems(userId),
    orderBy: [{ order: { createdAt: "asc" } }, { service: { sortOrder: "asc" } }, { id: "asc" }],
    select: {
      id: true,
      serviceName: true,
      service: { select: { name: true, serviceCode: true } },
      marketplaces: { orderBy: { marketplace: { sortOrder: "asc" } }, select: { marketplace: marketplaceSelect } },
      delivery: { select: { id: true, startDate: true } },
    },
  });
  const byDelivery = await summaries(items.flatMap((item) => item.delivery?.id ?? []));

  const services = items.map(({ id, serviceName, service, marketplaces, delivery }) => {
    const summary = byDelivery[delivery?.id];
    return {
      id,
      code: service.serviceCode, // chooses the icon
      name: serviceName ?? service.name,
      marketplaces: marketplaces.map((row) => row.marketplace),
      startDate: delivery?.startDate ?? null, // null = our team has not planned the work yet
      total: summary?.total ?? 0,
      counts: summary?.counts ?? null,
      // Average of the tasks, rounded down so 100% always means everything is completed
      progress: summary ? Math.floor(summary.points / summary.total) : 0,
    };
  });

  const all = Object.values(byDelivery);
  const sum = (value) => all.reduce((result, summary) => result + value(summary), 0);
  const total = sum((summary) => summary.total);
  return {
    services,
    overall: {
      total,
      completed: sum((summary) => summary.counts.COMPLETED),
      progress: total ? Math.floor(sum((summary) => summary.points) / total) : 0,
    },
  };
}

export async function listServiceTasks(userId, serviceId, { page, limit, status: sellerStatus }) {
  const item = await prisma.serviceOrderItem.findFirst({
    where: { AND: [{ id: serviceId }, ownItems(userId)] },
    select: { delivery: { select: { id: true } } },
  });
  if (!item) throw new ApiError(404, "Service not found");
  if (!item.delivery) return { tasks: [], pagination: { page, limit, total: 0, totalPages: 0 } };

  const today = toBillingDay(new Date());
  const where = { deliveryId: item.delivery.id, AND: [VISIBLE, withSellerStatus(sellerStatus, today)] };
  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      // Open tasks first by deadline, then the latest completed ones
      orderBy: [{ completedAt: { sort: "desc", nulls: "first" } }, { dueDate: "asc" }, { sortOrder: "asc" }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true, title: true, status: true, progress: true, dueDate: true, completedAt: true,
        orderItemMarketplace: { select: { marketplace: marketplaceSelect } },
      },
    }),
    prisma.task.count({ where }),
  ]);
  return {
    tasks: tasks.map(({ orderItemMarketplace, status, ...task }) => ({
      ...task,
      status: toSellerStatus(status, task.dueDate < today),
      marketplace: orderItemMarketplace?.marketplace ?? null,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}
