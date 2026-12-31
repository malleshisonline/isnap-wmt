// Task templates: the tasks a department does for each of its services.
// `access` is { user, scope } from requirePermission.
import { prisma } from "../../../../config/db.js";
import { writeAudit } from "../../../../core/audit.js";
import { scopeFor } from "../../../../core/scope.js";
import { httpError } from "../catalogue.shared.js";

const serviceScope = ({ user, scope }) => scopeFor(user, scope, { departmentField: "departmentId" });

const serviceFields = {
  id: true,
  name: true,
  serviceCode: true,
  status: true,
  needsMarketplaces: true,
  department: { select: { id: true, name: true } },
};

const taskInclude = {
  marketplaces: {
    select: { marketplace: { select: { id: true, name: true } } },
    orderBy: { marketplace: { name: "asc" } },
  },
};

const presentTask = ({ marketplaces, ...task }) => ({
  ...task,
  marketplaces: marketplaces.map(({ marketplace }) => marketplace),
});

// Outside the user's department it is "not found", so its existence doesn't leak
const findService = async (id, access, select = serviceFields) => {
  const service = await prisma.service.findFirst({ where: { AND: [{ id }, serviceScope(access)] }, select });
  if (!service) throw httpError(404, "Service not found.");
  return service;
};

const findTask = async (id, access) => {
  const task = await prisma.taskDefinition.findFirst({
    where: { AND: [{ id }, { template: { service: serviceScope(access) } }] },
    include: { ...taskInclude, template: { select: { serviceId: true } } },
  });
  if (!task) throw httpError(404, "Task not found.");
  return task;
};

// currentIds: marketplaces already on the task. They may stay even if the service dropped them since.
const assertFitsService = async (task, serviceId, access, currentIds = []) => {
  if (task.scope !== "PER_MARKETPLACE") return;
  const service = await findService(serviceId, access, {
    needsMarketplaces: true,
    marketplaces: { select: { marketplaceId: true } },
  });
  if (!service.needsMarketplaces) {
    throw httpError(400, "This service has no marketplaces, so its tasks can only be created once per service.");
  }
  const allowed = new Set([...currentIds, ...service.marketplaces.map((m) => m.marketplaceId)]);
  if (task.marketplaceIds.some((id) => !allowed.has(id))) {
    throw httpError(400, "One of the selected marketplaces is not offered for this service.");
  }
};

export const listTemplates = async (access) => {
  const services = await prisma.service.findMany({
    where: serviceScope(access),
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      ...serviceFields,
      taskTemplates: {
        where: { status: "ACTIVE" },
        select: {
          tasks: { where: { status: "ACTIVE" }, select: { repeat: true } },
          _count: { select: { tasks: true } }, // inactive ones too
        },
      },
    },
  });
  return services.map(({ taskTemplates: [template], ...service }) => {
    const tasks = template?.tasks ?? [];
    const recurring = tasks.filter((task) => task.repeat !== "NONE").length;
    return {
      ...service,
      fixedTasks: tasks.length - recurring,
      recurringTasks: recurring,
      totalTasks: template?._count.tasks ?? 0,
    };
  });
};

export const getTemplate = async (serviceId, access) => {
  const { marketplaces, taskTemplates: [template], ...service } = await findService(serviceId, access, {
    ...serviceFields,
    marketplaces: {
      select: { marketplace: { select: { id: true, name: true } } },
      orderBy: { marketplace: { name: "asc" } },
    },
    taskTemplates: {
      where: { status: "ACTIVE" },
      select: {
        tasks: { orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], include: taskInclude },
      },
    },
  });
  return {
    ...service,
    marketplaces: marketplaces.map(({ marketplace }) => marketplace),
    tasks: (template?.tasks ?? []).map(presentTask),
  };
};

// The first task also creates the service's template
export const createTask = async (serviceId, input, access) => {
  await findService(serviceId, access, { id: true });
  await assertFitsService(input, serviceId, access);
  const { marketplaceIds, ...fields } = input;

  return prisma.$transaction(async (tx) => {
    const template = await tx.taskTemplate.upsert({
      where: { activeKey: serviceId },
      update: {},
      create: { serviceId, activeKey: serviceId },
    });
    const task = await tx.taskDefinition.create({
      data: {
        ...fields,
        templateId: template.id,
        marketplaces: { create: marketplaceIds.map((marketplaceId) => ({ marketplaceId })) },
      },
      include: taskInclude,
    });
    await writeAudit(tx, {
      actorId: access.user.id,
      action: "task-template.task-created",
      entity: "TaskDefinition",
      entityId: task.id,
      after: input,
    });
    return presentTask(task);
  });
};

export const updateTask = async (id, input, access) => {
  const { template, ...current } = await findTask(id, access);
  await assertFitsService(input, template.serviceId, access, current.marketplaces.map((m) => m.marketplace.id));
  const { marketplaceIds, ...fields } = input;

  return prisma.$transaction(async (tx) => {
    const task = await tx.taskDefinition.update({
      where: { id },
      data: {
        ...fields,
        marketplaces: { deleteMany: {}, create: marketplaceIds.map((marketplaceId) => ({ marketplaceId })) },
      },
      include: taskInclude,
    });
    await writeAudit(tx, {
      actorId: access.user.id,
      action: "task-template.task-updated",
      entity: "TaskDefinition",
      entityId: id,
      before: presentTask(current),
      after: input,
    });
    return presentTask(task);
  });
};

export const updateTaskStatus = async (id, status, access) => {
  const current = await findTask(id, access);
  return prisma.$transaction(async (tx) => {
    const task = await tx.taskDefinition.update({ where: { id }, data: { status }, include: taskInclude });
    await writeAudit(tx, {
      actorId: access.user.id,
      action: "task-template.task-status-changed",
      entity: "TaskDefinition",
      entityId: id,
      before: { status: current.status },
      after: { status },
    });
    return presentTask(task);
  });
};

// Already used for a seller: it stays, so their tasks keep pointing to where they came from
const USED = { OR: [{ generated: { some: {} } }, { schedules: { some: {} } }] };

export const deleteTask = async (id, access) => {
  const { template, ...current } = await findTask(id, access);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.taskDefinition.deleteMany({ where: { id, NOT: USED } });
    if (!count) {
      throw httpError(409, "This task was already used for a seller and cannot be deleted. Deactivate it instead.");
    }
    await writeAudit(tx, {
      actorId: access.user.id,
      action: "task-template.task-deleted",
      entity: "TaskDefinition",
      entityId: id,
      before: { ...presentTask(current), serviceId: template.serviceId },
    });
  });
};

// Deletes all tasks of the service's template. The service itself stays.
export const deleteTemplate = async (serviceId, access) => {
  await findService(serviceId, access, { id: true });
  await prisma.$transaction(async (tx) => {
    const template = await tx.taskTemplate.findUnique({
      where: { activeKey: serviceId },
      include: { tasks: { include: taskInclude } },
    });
    if (!template) throw httpError(404, "This service has no task template.");

    const used = await tx.taskDefinition.count({ where: { AND: [{ templateId: template.id }, USED] } });
    if (used > 0) {
      throw httpError(
        409,
        `${used} task(s) in this template were already used for sellers, so it cannot be deleted. Open it and deactivate those tasks instead.`,
      );
    }
    await tx.taskTemplate.delete({ where: { id: template.id } });
    await writeAudit(tx, {
      actorId: access.user.id,
      action: "task-template.deleted",
      entity: "TaskTemplate",
      entityId: template.id,
      before: { serviceId, tasks: template.tasks.map(presentTask) },
    });
  });
};
