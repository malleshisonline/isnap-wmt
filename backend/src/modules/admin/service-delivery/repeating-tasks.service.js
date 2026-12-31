// Creates the tasks of repeating schedules (KAM work), and sets who normally does them.
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import { toBillingDay } from "../../seller/bills/bill.dates.js";
import { httpError } from "../master-data/catalogue.shared.js";
import { lockEmployees } from "../tasks/open-tasks.js";
import { findItem, getPurchased } from "./purchased-services.service.js";
import { dueDay } from "./repeat-days.js";
import { addWorkingDays, isWorkingDay } from "./working-days.js";

// The regular employee, if they can still take work of this department
const availableEmployee = async (tx, { assigneeId, assigneeSetById, delivery }) => {
  if (!assigneeId || !assigneeSetById) return null;
  await lockEmployees(tx, [assigneeId]);
  return tx.employee.findFirst({
    where: { id: assigneeId, departmentId: delivery.departmentId, user: { accountStatus: "ACTIVE" } },
    select: { id: true },
  });
};

// true when a task was created
const runSchedule = (id, today) =>
  prisma.$transaction(async (tx) => {
    // Two runs at the same time wait here, and the second one finds the day already checked
    await tx.$queryRaw`SELECT "id" FROM "TaskSchedule" WHERE "id" = ${id} FOR UPDATE`;
    const schedule = await tx.taskSchedule.findUnique({
      where: { id },
      include: {
        delivery: {
          select: {
            departmentId: true,
            orderItem: { select: { order: { select: { sellerProfile: { select: { user: { select: { accountStatus: true } } } } } } } },
          },
        },
      },
    });
    if (schedule.checkedOn && schedule.checkedOn >= today) return false;
    await tx.taskSchedule.update({ where: { id }, data: { checkedOn: today } });

    // While the seller is suspended the days pass without tasks, and are not made up for later
    if (schedule.delivery.orderItem.order.sellerProfile.user.accountStatus !== "ACTIVE") return false;
    const day = dueDay(schedule, today);
    if (!day) return false;

    const employee = await availableEmployee(tx, schedule);
    const task = await tx.task.create({
      data: {
        deliveryId: schedule.deliveryId,
        departmentId: schedule.delivery.departmentId,
        definitionId: schedule.definitionId,
        orderItemMarketplaceId: schedule.orderItemMarketplaceId,
        generationKey: `${schedule.generationKey}:${day.toISOString().slice(0, 10)}`,
        title: schedule.title,
        instructions: schedule.instructions,
        priority: schedule.priority,
        sortOrder: schedule.sortOrder,
        startDate: today,
        dueDate: addWorkingDays(today, schedule.dueDays), // from today, so a late run doesn't create overdue work
        ...(employee && { status: "ASSIGNED", assigneeId: employee.id }),
      },
    });
    if (employee) {
      await tx.taskAssignment.create({
        data: { taskId: task.id, employeeId: employee.id, assignedById: schedule.assigneeSetById, activeKey: task.id },
      });
    }
    return true;
  });

// Safe to run any number of times a day. deliveryId: only one purchased service.
export const createDueTasks = async ({ now = new Date(), deliveryId } = {}) => {
  const today = toBillingDay(now);
  if (!isWorkingDay(today)) return 0; // Sunday's work is created on Monday
  const schedules = await prisma.taskSchedule.findMany({
    where: {
      deliveryId,
      startDate: { lte: today },
      AND: [
        { OR: [{ endDate: null }, { endDate: { gte: today } }] },
        { OR: [{ checkedOn: null }, { checkedOn: { lt: today } }] },
      ],
    },
    select: { id: true },
    orderBy: { id: "asc" },
  });

  let created = 0;
  for (const { id } of schedules) {
    try {
      if (await runSchedule(id, today)) created += 1;
    } catch (error) {
      console.error(`Repeating task ${id}:`, error.message); // the others continue; the next run tries again
    }
  }
  return created;
};

// Tasks created from now on go to this employee. Existing tasks stay as they are. null = nobody.
export const setRegularEmployee = async (itemId, scheduleId, employeeId, access) => {
  const item = await findItem(itemId, access);
  const schedule = item.delivery && (await prisma.taskSchedule.findFirst({ where: { id: scheduleId, deliveryId: item.delivery.id } }));
  if (!schedule) throw httpError(404, "Repeating task not found.");

  if (employeeId) {
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, departmentId: item.delivery.departmentId, user: { accountStatus: "ACTIVE" } },
    });
    if (!employee) throw httpError(400, "Choose an active employee of the service's department.");
  }
  await prisma.$transaction(async (tx) => {
    await tx.taskSchedule.update({
      where: { id: scheduleId },
      data: { assigneeId: employeeId, assigneeSetById: employeeId && access.user.id },
    });
    await writeAudit(tx, {
      actorId: access.user.id, action: "task-schedule.assignee-changed", entity: "TaskSchedule", entityId: scheduleId,
      before: { assigneeId: schedule.assigneeId }, after: { assigneeId: employeeId },
    });
  });
  return getPurchased(itemId, access);
};
