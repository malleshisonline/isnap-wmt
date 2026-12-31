// Services that sellers bought, and generating the tasks to deliver them.
// `access` is { user, scope } from requirePermission.
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import { scopeFor } from "../../../core/scope.js";
import { addDays, addMonths, toBillingDay } from "../../seller/bills/bill.dates.js";
import { httpError, paginate } from "../master-data/catalogue.shared.js";
import { nextDay } from "./repeat-days.js";
import { planTasks } from "./task-plan.js";

// Purchased = agreement signed, anything due paid, onboarding finished
export const PURCHASED = { order: { status: "AGREED", sellerProfile: { onboarding: { status: "COMPLETED" } } } };

// Before generation the work belongs to the service's department, afterwards to the team that started it
const inScope = ({ user, scope }) => {
  const own = scopeFor(user, scope, { departmentField: "departmentId" });
  if (!Object.keys(own).length) return {};
  return { OR: [{ delivery: { is: null }, service: own }, { delivery: { is: own } }] };
};

const marketplaces = {
  orderBy: { marketplace: { sortOrder: "asc" } },
  select: { id: true, marketplaceId: true, skuCount: true, marketplace: { select: { name: true } } },
};

const itemSelect = {
  id: true,
  serviceId: true,
  serviceName: true,
  planName: true,
  termMonths: true,
  marketplaces,
  service: {
    select: {
      name: true,
      departmentId: true,
      department: { select: { name: true } },
      taskTemplates: {
        where: { status: "ACTIVE" },
        select: { tasks: { where: { status: "ACTIVE" }, select: { id: true } } },
      },
    },
  },
  delivery: {
    select: { id: true, departmentId: true, startDate: true, createdAt: true, department: { select: { name: true } }, generatedBy: { select: { name: true } } },
  },
  order: {
    select: {
      sellerProfile: {
        select: {
          businessName: true, sellerName: true, mobileNumber: true, spocName: true, spocMobileNumber: true,
          user: { select: { accountStatus: true } },
          onboarding: { select: { completedAt: true } },
        },
      },
    },
  },
};

// Never includes prices: delivery teams don't need them
const present = (item) => {
  const { user, onboarding, ...seller } = item.order.sellerProfile;
  return {
    id: item.id,
    serviceName: item.serviceName ?? item.service.name,
    planName: item.planName,
    termMonths: item.termMonths,
    departmentName: (item.delivery ?? item.service).department.name,
    marketplaces: item.marketplaces.map((m) => ({ id: m.id, name: m.marketplace.name, skuCount: m.skuCount })),
    seller: { ...seller, suspended: user.accountStatus !== "ACTIVE" },
    purchasedAt: onboarding.completedAt,
    templateReady: item.service.taskTemplates.some((template) => template.tasks.length > 0),
    delivery: item.delivery && {
      departmentId: item.delivery.departmentId,
      startDate: item.delivery.startDate,
      generatedAt: item.delivery.createdAt,
      generatedBy: item.delivery.generatedBy.name,
    },
  };
};

export const findItem = async (id, access, client = prisma) => {
  const item = await client.serviceOrderItem.findFirst({
    where: { AND: [{ id }, PURCHASED, inScope(access)] },
    select: itemSelect,
  });
  if (!item) throw httpError(404, "Purchased service not found.");
  return item;
};

// { deliveryId: { total, completed } }, without cancelled tasks
const progressOf = async (deliveryIds) => {
  const rows = await prisma.task.groupBy({
    by: ["deliveryId", "status"],
    where: { deliveryId: { in: deliveryIds }, status: { not: "CANCELLED" } },
    _count: true,
  });
  const progress = {};
  for (const row of rows) {
    const entry = (progress[row.deliveryId] ??= { total: 0, completed: 0 });
    entry.total += row._count;
    if (row.status === "COMPLETED") entry.completed += row._count;
  }
  return progress;
};

export const listPurchased = async ({ page, limit, search, state }, access) => {
  const matches = (field) => ({ [field]: { contains: search, mode: "insensitive" } });
  const where = {
    AND: [
      PURCHASED,
      inScope(access),
      state === "WAITING" ? { delivery: { is: null } } : {},
      state === "GENERATED" ? { delivery: { isNot: null } } : {},
      search
        ? { OR: [matches("serviceName"), { order: { sellerProfile: { OR: [matches("businessName"), matches("sellerName")] } } }] }
        : {},
    ],
  };
  const [items, total] = await prisma.$transaction([
    prisma.serviceOrderItem.findMany({
      where,
      select: itemSelect,
      orderBy: [{ order: { sellerProfile: { onboarding: { completedAt: "desc" } } } }, { service: { sortOrder: "asc" } }, { id: "asc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.serviceOrderItem.count({ where }),
  ]);
  const progress = await progressOf(items.flatMap((item) => item.delivery?.id ?? []));
  return {
    services: items.map((item) => ({
      ...present(item),
      progress: item.delivery && (progress[item.delivery.id] ?? { total: 0, completed: 0 }),
    })),
    pagination: paginate(page, limit, total),
  };
};

const byMarketplaceName = (item) => {
  const names = new Map(item.marketplaces.map((m) => [m.id, m.marketplace.name]));
  return ({ orderItemMarketplaceId }) => names.get(orderItemMarketplaceId) ?? null;
};

const presentTasks = (item, { tasks, schedules }) => {
  const marketplaceOf = byMarketplaceName(item);
  return {
    tasks: tasks.map((task) => ({
      key: task.generationKey ?? task.id,
      title: task.title, priority: task.priority, dueDate: task.dueDate, status: task.status ?? "UNASSIGNED",
      marketplace: marketplaceOf(task),
    })),
    schedules: schedules.map((schedule) => ({
      key: schedule.generationKey,
      title: schedule.title, priority: schedule.priority, repeat: schedule.repeat, weekDays: schedule.weekDays,
      monthDay: schedule.monthDay, dueDays: schedule.dueDays, endDate: schedule.endDate,
      marketplace: marketplaceOf(schedule),
      nextDate: nextDay(schedule),
      // Only for schedules that exist, not in the preview
      id: schedule.id,
      assignee: schedule.assignee && {
        id: schedule.assignee.id,
        name: schedule.assignee.user.name,
        // Otherwise new tasks start unassigned
        available: schedule.assignee.user.accountStatus === "ACTIVE" && schedule.assignee.departmentId === item.delivery.departmentId,
      },
    })),
  };
};

export const getPurchased = async (id, access) => {
  const item = await findItem(id, access);
  if (!item.delivery) return { ...present(item), tasks: [], schedules: [] };

  const where = { deliveryId: item.delivery.id };
  const orderBy = [{ sortOrder: "asc" }, { title: "asc" }, { id: "asc" }];
  const [tasks, schedules] = await Promise.all([
    prisma.task.findMany({ where, orderBy }),
    prisma.taskSchedule.findMany({
      where,
      orderBy,
      include: { assignee: { select: { id: true, departmentId: true, user: { select: { name: true, accountStatus: true } } } } },
    }),
  ]);
  return { ...present(item), ...presentTasks(item, { tasks, schedules }) };
};

// Everything that must be true before tasks can be generated, and the resulting plan
const planFor = async (item, startDate, client = prisma) => {
  if (item.delivery) throw httpError(409, "Tasks were already generated for this service.");
  const { user, onboarding } = item.order.sellerProfile;
  if (user.accountStatus !== "ACTIVE") throw httpError(409, "This seller's account is not active.");

  // The plan's term runs with its monthly bills: from the day onboarding was completed
  const endDate = item.termMonths && addDays(addMonths(toBillingDay(onboarding.completedAt), item.termMonths), -1);
  if (endDate && startDate > endDate) throw httpError(400, "The start date is after the end of the seller's plan.");

  const definitions = await client.taskDefinition.findMany({
    where: { status: "ACTIVE", template: { serviceId: item.serviceId, status: "ACTIVE" } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { marketplaces: { select: { marketplaceId: true } } },
  });
  if (!definitions.length) {
    throw httpError(409, "This service has no active tasks in its template. Add them in Master Data, Task Templates.");
  }
  const plan = planTasks({ item, definitions, startDate, endDate });
  if (!plan.tasks.length && !plan.schedules.length) {
    throw httpError(409, "No task in the template applies to the marketplaces this seller chose.");
  }
  return plan;
};

export const previewTasks = async (id, startDate, access) => {
  const item = await findItem(id, access);
  const plan = await planFor(item, startDate);
  return { ...presentTasks(item, plan), skipped: plan.skipped };
};

// All or nothing. The unique orderItemId makes a second click or a second manager fail.
export const generateTasks = async (id, startDate, access) => {
  try {
    return await prisma.$transaction(async (tx) => {
      const item = await findItem(id, access, tx);
      const plan = await planFor(item, startDate, tx);
      const { departmentId } = item.service;
      const delivery = await tx.serviceDelivery.create({
        data: { orderItemId: id, departmentId, startDate, generatedById: access.user.id },
      });
      await tx.task.createMany({ data: plan.tasks.map((task) => ({ ...task, deliveryId: delivery.id, departmentId })) });
      await tx.taskSchedule.createMany({ data: plan.schedules.map((schedule) => ({ ...schedule, deliveryId: delivery.id })) });
      await writeAudit(tx, {
        actorId: access.user.id,
        action: "service-delivery.generated",
        entity: "ServiceDelivery",
        entityId: delivery.id,
        after: { orderItemId: id, startDate, tasks: plan.tasks.length, schedules: plan.schedules.length },
      });
      return { deliveryId: delivery.id };
    });
  } catch (error) {
    if (error.code === "P2002") throw httpError(409, "Tasks were already generated for this service.");
    throw error;
  }
};
