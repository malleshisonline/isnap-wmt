// In-app notifications about tasks. `tx` is the transaction that changes the task.
import { notify } from "../../shared/notifications/notifications.service.js";

const PATH = "tasks/all-tasks";

const about = {
  title: true,
  departmentId: true,
  assignee: { select: { userId: true, user: { select: { name: true } } } },
  orderItemMarketplace: { select: { marketplace: { select: { name: true } } } },
  delivery: {
    select: {
      orderItem: {
        select: {
          serviceName: true,
          service: { select: { name: true } },
          order: { select: { sellerProfile: { select: { userId: true, businessName: true, sellerName: true } } } },
        },
      },
    },
  },
};

const describe = ({ title, departmentId, assignee, orderItemMarketplace, delivery: { orderItem } }) => {
  const seller = orderItem.order.sellerProfile;
  const service = orderItem.serviceName ?? orderItem.service.name;
  const marketplace = orderItemMarketplace?.marketplace.name;
  return {
    title,
    departmentId,
    assignee,
    work: marketplace ? `${service}, ${marketplace}` : service,
    seller: seller.businessName ?? seller.sellerName,
    sellerUserId: seller.userId,
  };
};

// Tells the employee who gets the tasks. One message, also for many tasks.
// actorId: who assigned them; leave it out when a job did.
export async function notifyTasksAssigned(tx, { taskIds, employeeId, actorId }) {
  const { userId } = await tx.employee.findUniqueOrThrow({ where: { id: employeeId }, select: { userId: true } });
  if (userId === actorId) return;

  const one = taskIds.length === 1 && describe(await tx.task.findUniqueOrThrow({ where: { id: taskIds[0] }, select: about }));
  await notify({
    userId,
    type: "TASK_ASSIGNED",
    title: one ? "New task assigned to you" : `${taskIds.length} tasks assigned to you`,
    body: one ? `"${one.title}" for ${one.seller} (${one.work}).` : "Open Tasks to accept or reject them.",
    path: PATH,
  }, tx);
}

// Tells the managers of the task's department, and the seller who bought the service.
// Only the assignee can complete a task, so they are the one who did it.
export async function notifyTaskCompleted(tx, taskId) {
  const task = describe(await tx.task.findUniqueOrThrow({ where: { id: taskId }, select: about }));
  const managers = await tx.user.findMany({
    where: {
      role: "MANAGER",
      accountStatus: "ACTIVE",
      id: { not: task.assignee.userId }, // a manager can also be the one who did the task
      employee: { departmentId: task.departmentId },
    },
    select: { id: true },
  });
  await notify([
    ...managers.map(({ id }) => ({
      userId: id,
      type: "TASK_COMPLETED",
      title: `Task completed: ${task.title}`,
      body: `${task.assignee.user.name} finished it for ${task.seller} (${task.work}).`,
      path: PATH,
    })),
    // No employee name or note, those are internal. No path: sellers don't have a task page yet.
    {
      userId: task.sellerUserId,
      type: "TASK_COMPLETED",
      title: `Task completed: ${task.title}`,
      body: `This work for your ${task.work} service is done.`,
    },
  ], tx);
}
