// Assigning tasks and working on them. `access` is { user, scope } from requirePermission.
//
//   UNASSIGNED -> ASSIGNED -> ACCEPTED -> IN_PROGRESS -> COMPLETED
//                     \-> REJECTED -> ASSIGNED (someone else)
//
// Every change locks the task first, so two people can never act on the same state.
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import { scopeFor } from "../../../core/scope.js";
import { toBillingDay } from "../../seller/bills/bill.dates.js";
import * as documents from "../../seller/documents/documents.service.js";
import * as products from "../../seller/products/products.service.js";
import { httpError, paginate } from "../master-data/catalogue.shared.js";
import { findItem } from "../service-delivery/purchased-services.service.js";
import { IN_HAND, lockEmployees } from "./open-tasks.js";
import { notifyTaskCompleted, notifyTasksAssigned } from "./task.notifications.js";

const FINISHED = ["COMPLETED", "CANCELLED"];

const taskScope = ({ user, scope }) =>
  scopeFor(user, scope, { ownerField: "assigneeId", departmentField: "departmentId" });

const listSelect = {
  id: true, title: true, priority: true, startDate: true, dueDate: true, status: true, progress: true,
  completedAt: true, departmentId: true, assigneeId: true,
  department: { select: { name: true } },
  assignee: { select: { id: true, profilePhotoUrl: true, user: { select: { name: true, accountStatus: true } } } },
  orderItemMarketplace: { select: { skuCount: true, marketplace: { select: { name: true, logoUrl: true } } } },
  delivery: {
    select: {
      orderItem: {
        select: {
          serviceName: true,
          order: { select: { sellerProfile: { select: { businessName: true, sellerName: true } } } },
        },
      },
    },
  },
};

const presentListed = (task, user) => {
  const { orderItem } = task.delivery;
  const { businessName, sellerName } = orderItem.order.sellerProfile;
  return {
    id: task.id,
    title: task.title,
    priority: task.priority,
    startDate: task.startDate,
    dueDate: task.dueDate,
    status: task.status,
    progress: task.progress,
    completedAt: task.completedAt,
    isOverdue: !FINISHED.includes(task.status) && task.dueDate < toBillingDay(new Date()),
    isMine: Boolean(user.employeeId) && task.assigneeId === user.employeeId,
    department: { id: task.departmentId, name: task.department.name },
    assignee: task.assignee && {
      id: task.assignee.id,
      name: task.assignee.user.name,
      photoUrl: task.assignee.profilePhotoUrl,
      active: task.assignee.user.accountStatus === "ACTIVE",
    },
    seller: businessName ?? sellerName,
    service: orderItem.serviceName,
    marketplace: task.orderItemMarketplace?.marketplace.name ?? null,
    marketplaceLogoUrl: task.orderItemMarketplace?.marketplace.logoUrl ?? null,
    skuCount: task.orderItemMarketplace?.skuCount ?? null,
  };
};

const overdue = () => ({ dueDate: { lt: toBillingDay(new Date()) }, status: { notIn: FINISHED } });

export const listTasks = async ({ page, limit, search, view, mine }, access) => {
  const base = { AND: [taskScope(access), mine ? { assigneeId: access.user.employeeId ?? "" } : {}] };
  const matches = (field) => ({ [field]: { contains: search, mode: "insensitive" } });
  const where = {
    AND: [
      base,
      view === "OVERDUE" ? overdue() : view ? { status: view } : {},
      search
        ? {
            OR: [
              matches("title"),
              { assignee: { user: matches("name") } },
              { delivery: { orderItem: { OR: [
                matches("serviceName"),
                { order: { sellerProfile: { OR: [matches("businessName"), matches("sellerName")] } } },
              ] } } },
            ],
          }
        : {},
    ],
  };
  const [tasks, total, statuses, late] = await Promise.all([
    prisma.task.findMany({
      where,
      select: listSelect,
      orderBy: [{ dueDate: "asc" }, { priority: "asc" }, { sortOrder: "asc" }, { id: "asc" }], // HIGH sorts first
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.task.count({ where }),
    prisma.task.groupBy({ by: ["status"], where: base, _count: true }),
    prisma.task.count({ where: { AND: [base, overdue()] } }),
  ]);
  return {
    tasks: tasks.map((task) => presentListed(task, access.user)),
    counts: { ...Object.fromEntries(statuses.map((row) => [row.status, row._count])), OVERDUE: late },
    pagination: paginate(page, limit, total),
  };
};

// The seller's documents hold ID proofs and bank details, so they open only for the person doing the
// work, and only while they are doing it. Product files follow the same rule.
const FILE_ACCESS = ["ACCEPTED", "IN_PROGRESS"];

const canOpenFiles = (task, user) =>
  Boolean(user.employeeId) && task.assigneeId === user.employeeId && FILE_ACCESS.includes(task.status);

// Which documents are uploaded, for tasks of a service that needs them. Never a link or a bank detail.
const presentDocuments = async (task, user) => {
  const { service, order } = task.delivery.orderItem;
  if (!documents.serviceNeedsDocuments(service.serviceCode)) return null;
  const { completed, total, items } = await documents.getDocumentProgress(order.sellerProfile.userId);
  return { completed, total, items, canOpen: canOpenFiles(task, user) };
};

// What the seller sent for the listing. The image links are only for the person who may open them.
const presentProducts = async (task, user) => {
  const { service, order } = task.delivery.orderItem;
  if (!products.serviceNeedsProducts(service.serviceCode)) return null;
  const canOpen = canOpenFiles(task, user);
  const items = await products.listSubmissions(order.sellerProfile.userId);
  return { canOpen, items: items.map(({ url, ...item }) => ({ ...item, url: canOpen ? url : null })) };
};

const actorName = { select: { name: true } };

export const getTask = async (id, access) => {
  const task = await prisma.task.findFirst({
    where: { AND: [{ id }, taskScope(access)] },
    select: {
      ...listSelect,
      instructions: true,
      createdAt: true,
      createdBy: actorName,
      delivery: {
        select: {
          orderItem: {
            select: {
              serviceName: true,
              service: { select: { serviceCode: true } },
              order: { select: { sellerProfile: { select: {
                userId: true, businessName: true, sellerName: true, mobileNumber: true, spocName: true, spocMobileNumber: true,
              } } } },
            },
          },
        },
      },
      activities: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], include: { actor: actorName } },
      assignments: {
        orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
        include: { employee: { select: { user: actorName } }, assignedBy: actorName },
      },
    },
  });
  if (!task) throw httpError(404, "Task not found.");

  const { mobileNumber, spocName, spocMobileNumber } = task.delivery.orderItem.order.sellerProfile;
  return {
    ...presentListed(task, access.user),
    instructions: task.instructions,
    createdAt: task.createdAt,
    addedBy: task.createdBy?.name ?? null,
    contact: { mobileNumber, spocName, spocMobileNumber },
    documents: await presentDocuments(task, access.user),
    products: await presentProducts(task, access.user),
    activities: task.activities.map(({ id: key, type, progress, note, createdAt, actor }) => ({
      id: key, type, progress, note, createdAt, by: actor.name,
    })),
    // Who had the task before, and why they rejected it, is for managers
    assignments: access.scope === "OWN" ? null : task.assignments.map((row) => ({
      id: row.id,
      employee: row.employee.user.name,
      assignedBy: row.assignedBy.name,
      status: row.status,
      reason: row.reason,
      rejectReason: row.rejectReason,
      assignedAt: row.assignedAt,
      respondedAt: row.respondedAt,
      endedAt: row.endedAt,
    })),
  };
};

const lockTasks = async (tx, ids, where) => {
  await tx.$queryRaw`SELECT "id" FROM "Task" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;
  const tasks = await tx.task.findMany({ where: { AND: [{ id: { in: ids } }, where] } });
  if (tasks.length !== ids.length) throw httpError(404, "Task not found.");
  return tasks;
};

// ---- Managers ----

// Active employees of a department, with how much they already have to do
export const listAssignees = async (departmentId, access) => {
  const employees = await prisma.employee.findMany({
    where: {
      AND: [{ departmentId, user: { accountStatus: "ACTIVE" } }, scopeFor(access.user, access.scope, { departmentField: "departmentId" })],
    },
    orderBy: { user: { name: "asc" } },
    select: { id: true, user: actorName, _count: { select: { tasks: { where: { status: { in: IN_HAND } } } } } },
  });
  return employees.map((employee) => ({ id: employee.id, name: employee.user.name, openTasks: employee._count.tasks }));
};

const assertCanAssign = async (tx, tasks, employeeId, reason) => {
  const [{ departmentId }] = tasks;
  if (tasks.some((task) => task.departmentId !== departmentId)) {
    throw httpError(400, "Choose tasks from one department at a time.");
  }
  const employee = await tx.employee.findFirst({
    where: { id: employeeId, departmentId, user: { accountStatus: "ACTIVE" } },
    select: { user: actorName },
  });
  if (!employee) throw httpError(400, "Choose an active employee of the task's department.");
  const { name } = employee.user;

  for (const task of tasks) {
    if (FINISHED.includes(task.status)) throw httpError(409, `"${task.title}" is already ${task.status.toLowerCase()}.`);
    if (task.assigneeId === employeeId) throw httpError(409, `${name} already has "${task.title}".`);
    if (IN_HAND.includes(task.status) && !reason) {
      throw httpError(400, `"${task.title}" is already with an employee. Give a reason for reassigning it.`);
    }
  }

  // A rejected task goes to someone else, not back to the person who just rejected it
  const last = await tx.taskAssignment.findMany({
    where: { taskId: { in: tasks.filter((task) => task.status === "REJECTED").map((task) => task.id) } },
    orderBy: [{ taskId: "asc" }, { assignedAt: "desc" }, { id: "desc" }],
    distinct: ["taskId"],
    select: { employeeId: true, task: { select: { title: true } } },
  });
  const back = last.find((row) => row.employeeId === employeeId);
  if (back) throw httpError(409, `${name} rejected "${back.task.title}". Choose another employee.`);
};

// Also reassigns. All of the tasks change, or none.
export const assignTasks = async ({ taskIds, employeeId, reason }, access) => {
  await prisma.$transaction(async (tx) => {
    await lockEmployees(tx, [employeeId]);
    const tasks = await lockTasks(tx, taskIds, taskScope(access));
    await assertCanAssign(tx, tasks, employeeId, reason);

    const now = new Date();
    const inHand = new Set(tasks.filter((task) => IN_HAND.includes(task.status)).map((task) => task.id));
    await tx.taskAssignment.updateMany({
      where: { activeKey: { in: taskIds } },
      data: { status: "REASSIGNED", activeKey: null, endedAt: now },
    });
    await tx.taskAssignment.createMany({
      data: tasks.map(({ id }) => ({
        taskId: id, employeeId, assignedById: access.user.id, activeKey: id, assignedAt: now,
        reason: inHand.has(id) ? reason : null,
      })),
    });
    // Progress stays: the next person continues the same task
    await tx.task.updateMany({ where: { id: { in: taskIds } }, data: { assigneeId: employeeId, status: "ASSIGNED" } });
    await tx.auditLog.createMany({
      data: tasks.map((task) => ({
        actorId: access.user.id,
        action: task.status === "UNASSIGNED" ? "task.assigned" : "task.reassigned",
        entity: "Task",
        entityId: task.id,
        before: { status: task.status, assigneeId: task.assigneeId },
        after: { assigneeId: employeeId, reason: reason ?? null },
      })),
    });
    await notifyTasksAssigned(tx, { taskIds, employeeId, actorId: access.user.id });
  });
  return { assigned: taskIds.length };
};

export const cancelTask = async (id, reason, access) => {
  await prisma.$transaction(async (tx) => {
    const [task] = await lockTasks(tx, [id], taskScope(access));
    if (FINISHED.includes(task.status)) throw httpError(409, `This task is already ${task.status.toLowerCase()}.`);
    await tx.taskAssignment.updateMany({
      where: { activeKey: id },
      data: { status: "CANCELLED", activeKey: null, endedAt: new Date() },
    });
    await tx.task.update({ where: { id }, data: { status: "CANCELLED", assigneeId: null } });
    await tx.taskActivity.create({ data: { taskId: id, actorId: access.user.id, type: "CANCELLED", note: reason } });
    await writeAudit(tx, {
      actorId: access.user.id, action: "task.cancelled", entity: "Task", entityId: id,
      before: { status: task.status, assigneeId: task.assigneeId }, after: { reason },
    });
  });
  return getTask(id, access);
};

// Extra work the template doesn't cover, for a service whose tasks were already generated
export const createManualTask = async (itemId, { marketplaceId, ...fields }, access) => {
  const item = await findItem(itemId, access);
  if (!item.delivery) throw httpError(409, "Generate this service's tasks first. Then you can add more by hand.");
  if (item.order.sellerProfile.user.accountStatus !== "ACTIVE") throw httpError(409, "This seller's account is not active.");
  if (marketplaceId && !item.marketplaces.some((m) => m.id === marketplaceId)) {
    throw httpError(400, "The seller didn't choose this marketplace for the service.");
  }
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        ...fields,
        deliveryId: item.delivery.id,
        departmentId: item.delivery.departmentId,
        orderItemMarketplaceId: marketplaceId ?? null,
        startDate: toBillingDay(new Date()),
        createdById: access.user.id,
      },
    });
    await writeAudit(tx, { actorId: access.user.id, action: "task.created", entity: "Task", entityId: task.id, after: fields });
    return { id: task.id, title: task.title };
  });
};

// ---- The employee who has the task ----

// Only the current assignee, whatever their scope: a manager can't accept or finish it for them.
// from: the statuses this action is possible in.
const changeOwnTask = async (id, access, { from, problem }, change) => {
  await prisma.$transaction(async (tx) => {
    const [task] = await lockTasks(tx, [id], { assigneeId: access.user.employeeId ?? "" });
    if (!from.includes(task.status)) throw httpError(409, problem);
    await change(tx, new Date());
  });
};

const log = (tx, taskId, access, type, data) =>
  tx.taskActivity.create({ data: { taskId, actorId: access.user.id, type, ...data } });

const NOT_PENDING = "You can only accept or reject a task that is waiting for your answer.";

export const acceptTask = async (id, access) => {
  await changeOwnTask(id, access, { from: ["ASSIGNED"], problem: NOT_PENDING }, async (tx, now) => {
    await tx.task.update({ where: { id }, data: { status: "ACCEPTED" } });
    await tx.taskAssignment.update({ where: { activeKey: id }, data: { status: "ACCEPTED", respondedAt: now } });
  });
  return getTask(id, access);
};

// The task leaves the employee's list, so there is nothing to return
export const rejectTask = (id, reason, access) =>
  changeOwnTask(id, access, { from: ["ASSIGNED"], problem: NOT_PENDING }, async (tx, now) => {
    await tx.task.update({ where: { id }, data: { status: "REJECTED", assigneeId: null } });
    await tx.taskAssignment.update({
      where: { activeKey: id },
      data: { status: "REJECTED", rejectReason: reason, respondedAt: now, endedAt: now, activeKey: null },
    });
  });

export const startTask = async (id, access) => {
  await changeOwnTask(id, access, { from: ["ACCEPTED"], problem: "Accept the task before starting it." }, async (tx) => {
    await tx.task.update({ where: { id }, data: { status: "IN_PROGRESS" } });
    await log(tx, id, access, "STARTED");
  });
  return getTask(id, access);
};

const NOT_STARTED = "Start the task first.";

export const updateProgress = async (id, { progress, note }, access) => {
  await changeOwnTask(id, access, { from: ["IN_PROGRESS"], problem: NOT_STARTED }, async (tx) => {
    await tx.task.update({ where: { id }, data: { progress } });
    await log(tx, id, access, "PROGRESS", { progress, note });
  });
  return getTask(id, access);
};

export const completeTask = async (id, note, access) => {
  await changeOwnTask(id, access, { from: ["IN_PROGRESS"], problem: NOT_STARTED }, async (tx, now) => {
    await tx.task.update({ where: { id }, data: { status: "COMPLETED", progress: 100, completedAt: now } });
    await tx.taskAssignment.update({
      where: { activeKey: id },
      data: { status: "COMPLETED", endedAt: now, activeKey: null },
    });
    await log(tx, id, access, "COMPLETED", { note });
    await notifyTaskCompleted(tx, id);
  });
  return getTask(id, access);
};

// 404 for everyone except the assignee, whatever their scope: managers only see what is uploaded
// isNeeded: whether the task's service uses this kind of file
const findSellerOfOwnTask = async (id, access, isNeeded) => {
  const task = await prisma.task.findFirst({
    where: { id, assigneeId: access.user.employeeId ?? "" },
    select: {
      status: true,
      delivery: { select: { orderItem: { select: {
        service: { select: { serviceCode: true } },
        order: { select: { sellerProfile: { select: { userId: true } } } },
      } } } },
    },
  });
  if (!task || !isNeeded(task.delivery.orderItem.service.serviceCode)) {
    throw httpError(404, "Task not found.");
  }
  if (!FILE_ACCESS.includes(task.status)) {
    throw httpError(409, "You can open the seller's files only while you are working on the task.");
  }
  return task.delivery.orderItem.order.sellerProfile.userId;
};

export const getTaskDocumentLink = async (id, type, download, access) =>
  documents.getDocumentLink(
    await findSellerOfOwnTask(id, access, documents.serviceNeedsDocuments), type, access.user.id, { taskId: id, download },
  );

export const getTaskBankAccount = async (id, access) =>
  documents.getBankAccount(await findSellerOfOwnTask(id, access, documents.serviceNeedsDocuments), access.user.id, { taskId: id });

export const getTaskProductLink = async (id, submissionId, access) =>
  products.getFileLink(
    await findSellerOfOwnTask(id, access, products.serviceNeedsProducts), submissionId, access.user.id, { taskId: id },
  );

// ---- Both ----

export const addComment = async (id, note, access) => {
  const task = await prisma.task.findFirst({ where: { AND: [{ id }, taskScope(access)] }, select: { id: true } });
  if (!task) throw httpError(404, "Task not found.");
  await log(prisma, id, access, "COMMENT", { note });
  return getTask(id, access);
};
