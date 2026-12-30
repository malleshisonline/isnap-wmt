// Rules other modules need to know about tasks
import { httpError } from "../master-data/catalogue.shared.js";

// An employee has these; nobody else can work on them meanwhile
export const IN_HAND = ["ASSIGNED", "ACCEPTED", "IN_PROGRESS"];

// Assigning a task and moving an employee wait for each other, so neither can miss the other's change
export const lockEmployees = (tx, ids) =>
  tx.$queryRaw`SELECT "id" FROM "Employee" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;

// Tasks belong to a department, so an employee must hand them over before moving to another one.
// Call inside the transaction that moves them. departmentId null = a department being created.
export async function assertNoOpenTasks(tx, employeeIds, departmentId) {
  await lockEmployees(tx, employeeIds);
  const task = await tx.task.findFirst({
    where: {
      assigneeId: { in: employeeIds },
      status: { in: IN_HAND },
      ...(departmentId && { departmentId: { not: departmentId } }),
    },
    select: { assigneeId: true, assignee: { select: { user: { select: { name: true } } } } },
  });
  if (!task) return;
  const open = await tx.task.count({ where: { assigneeId: task.assigneeId, status: { in: IN_HAND } } });
  throw httpError(409, `${task.assignee.user.name} still has ${open} unfinished task(s). Reassign them before changing the department.`);
}
