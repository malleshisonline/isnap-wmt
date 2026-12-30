import { Role } from '@prisma/client';
// Adjust this path to wherever your shared PrismaClient instance lives
import { prisma } from '../../../../config/db.js';
import { scopeFor } from '../../../../core/scope.js';
import { isAdmin, requireFullScope } from '../teams.access.js';
import { assertNoOpenTasks } from '../../tasks/open-tasks.js';

// A department is "owned" by its members, so OWN and DEPARTMENT both mean the user's
// own department. `access` is { user, scope } from requirePermission.
const departmentScope = ({ user, scope }) =>
    scopeFor(user, scope === 'OWN' ? 'DEPARTMENT' : scope, { departmentField: 'id' });

const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const managerInclude = {
    select: {
        id: true,
        employeeCode: true,
        designation: true,
        user: { select: { id: true, name: true, email: true } },
    },
};

const countInclude = { select: { employees: true, leads: true, services: true } };

const ASSIGNABLE_ROLES = [Role.EMPLOYEE, Role.MANAGER];

/**
 * Loads the given employees and checks they can be moved into a department.
 * departmentId = the department they are moving into (null when it is being created).
 * An employee who manages a DIFFERENT department cannot be moved: change that
 * department's manager first.
 */
const loadAssignableEmployees = async (tx, employeeIds, departmentId = null) => {
    const employees = await tx.employee.findMany({
        where: { id: { in: employeeIds } },
        include: {
            user: { select: { name: true, role: true } },
            managedDepartment: { select: { id: true, name: true } },
        },
    });

    await assertNoOpenTasks(tx, employeeIds, departmentId);

    const foundIds = new Set(employees.map((e) => e.id));
    const missing = employeeIds.filter((id) => !foundIds.has(id));
    if (missing.length) {
        throw httpError(404, `Employee(s) not found: ${missing.join(', ')}`);
    }

    for (const employee of employees) {
        if (!ASSIGNABLE_ROLES.includes(employee.user.role)) {
            throw httpError(
                400,
                `${employee.user.name} cannot be added: users with the ${employee.user.role} role are not department employees`
            );
        }
        if (employee.managedDepartment && employee.managedDepartment.id !== departmentId) {
            throw httpError(
                409,
                `${employee.user.name} is the manager of "${employee.managedDepartment.name}". Change that department's manager first.`
            );
        }
    }

    return employees;
};

/**
 * Create a department, optionally with a manager and members, in one transaction.
 *  - employeeIds: existing employees to move into this department
 *  - managerId:   existing employee to make the manager (automatically added as a member)
 */
export const createDepartmentService = async (
    { name, description, managerId, employeeIds = [] },
    access,
) => {
    requireFullScope(access, 'Only users who can manage every department can create one');
    const duplicate = await prisma.department.findFirst({
        where: { name: { equals: name, mode: 'insensitive' } },
        select: { id: true },
    });
    if (duplicate) throw httpError(409, 'A department with this name already exists');

    // The manager is always a member of the department they manage
    const memberIds = [...new Set([...employeeIds, ...(managerId ? [managerId] : [])])];

    try {
        return await prisma.$transaction(async (tx) => {
            let managerUserId = null;

            if (memberIds.length) {
                const employees = await loadAssignableEmployees(tx, memberIds);
                if (managerId) {
                    managerUserId = employees.find((e) => e.id === managerId).userId;
                }
            }

            const department = await tx.department.create({
                data: { name, description: description ?? null },
            });

            if (memberIds.length) {
                await tx.employee.updateMany({
                    where: { id: { in: memberIds } },
                    data: { departmentId: department.id },
                });
            }

            if (managerId) {
                await tx.department.update({
                    where: { id: department.id },
                    data: { managerId },
                });
                await tx.user.update({
                    where: { id: managerUserId },
                    data: { role: Role.MANAGER },
                });
                await tx.employee.update({ where: { id: managerId }, data: { designation: 'Manager' } });
            }

            return tx.department.findUnique({
                where: { id: department.id },
                include: { manager: managerInclude, _count: countInclude },
            });
        });
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'A department with this name already exists');
        }
        throw err;
    }
};

/**
 * List all departments with their manager and counts.
 * Optional: { search } filters by name.
 */
export const getAllDepartmentsService = async ({ search } = {}, access) => {
    return prisma.department.findMany({
        where: {
            AND: [
                departmentScope(access),
                ...(search ? [{ name: { contains: search, mode: 'insensitive' } }] : []),
            ],
        },
        orderBy: { name: 'asc' },
        include: { manager: managerInclude, _count: countInclude },
    });
};

/**
 * Get one department with its manager, employees and counts.
 */
/**
 * id + name of every department, for dropdowns (lead form, services). Names are not
 * sensitive, and a user without ALL scope is still limited to their own department
 * when they save (see the leads service).
 */
export const listDepartmentOptionsService = async () =>
    prisma.department.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });

// Out-of-scope departments return 404 so their existence doesn't leak.
export const getDepartmentByIdService = async (id, access) => {
    const department = await prisma.department.findFirst({
        where: { AND: [{ id }, departmentScope(access)] },
        include: {
            manager: managerInclude,
            employees: {
                orderBy: { createdAt: 'asc' },
                select: {
                    id: true,
                    employeeCode: true,
                    designation: true,
                    user: { select: { id: true, name: true, email: true, role: true, accountStatus: true } },
                },
            },
            _count: countInclude,
        },
    });

    if (!department) throw httpError(404, 'Department not found');
    return department;
};

/**
 * Add employees to an existing department.
 * An employee belongs to exactly one department, so this MOVES them from
 * their current department. That is also how you "remove" someone from a
 * department: add them to another one.
 */
export const addEmployeesToDepartmentService = async (id, employeeIds, access) => {
    requireFullScope(access, 'Only users who can manage every department can move employees');
    const department = await prisma.department.findUnique({
        where: { id },
        select: { id: true },
    });
    if (!department) throw httpError(404, 'Department not found');

    const uniqueIds = [...new Set(employeeIds)];

    await prisma.$transaction(async (tx) => {
        await loadAssignableEmployees(tx, uniqueIds, id);
        await tx.employee.updateMany({
            where: { id: { in: uniqueIds } },
            data: { departmentId: id },
        });
    });

    return getDepartmentByIdService(id, access);
};

/**
 * Update name / description / manager.
 * managerId: string = assign that employee as manager, null = remove the manager.
 * Rules enforced:
 *  - the manager must be an employee of THIS department
 *  - an employee can manage only one department
 *  - the new manager's user role becomes MANAGER, the old manager's becomes EMPLOYEE
 */
export const updateDepartmentService = async (id, data, access) => {
    const existing = await prisma.department.findFirst({
        where: { AND: [{ id }, departmentScope(access)] },
        select: { id: true, managerId: true, manager: { select: { userId: true } } },
    });
    if (!existing) throw httpError(404, 'Department not found');

    const { managerId, ...fields } = data;

    // Changing the manager changes two people's account type (Manager/Employee), so it is Admin-only.
    if (managerId !== undefined && managerId !== existing.managerId && !isAdmin(access)) {
        throw httpError(403, 'Only an admin can change the department manager');
    }

    if (fields.name) {
        const duplicate = await prisma.department.findFirst({
            where: { name: { equals: fields.name, mode: 'insensitive' }, NOT: { id } },
            select: { id: true },
        });
        if (duplicate) throw httpError(409, 'A department with this name already exists');
    }

    try {
        return await prisma.$transaction(async (tx) => {
            const updateData = { ...fields };

            if (managerId !== undefined && managerId !== existing.managerId) {
                let newManagerUserId = null;

                if (managerId !== null) {
                    const employee = await tx.employee.findUnique({
                        where: { id: managerId },
                        include: {
                            user: { select: { id: true, role: true } },
                            managedDepartment: { select: { id: true } },
                        },
                    });

                    if (!employee) throw httpError(404, 'Employee not found');
                    if (employee.departmentId !== id) {
                        throw httpError(400, 'The manager must be an employee of this department');
                    }
                    if (employee.managedDepartment && employee.managedDepartment.id !== id) {
                        throw httpError(409, 'This employee already manages another department');
                    }
                    if (!ASSIGNABLE_ROLES.includes(employee.user.role)) {
                        throw httpError(400, 'Only users with the EMPLOYEE or MANAGER role can be a manager');
                    }
                    newManagerUserId = employee.user.id;
                }

                // Demote the old manager
                if (existing.manager) {
                    await tx.user.update({
                        where: { id: existing.manager.userId },
                        data: { role: Role.EMPLOYEE },
                    });
                    await tx.employee.update({ where: { id: existing.managerId }, data: { designation: 'Employee' } });
                }

                // Promote the new manager
                if (newManagerUserId) {
                    await tx.user.update({
                        where: { id: newManagerUserId },
                        data: { role: Role.MANAGER },
                    });
                    await tx.employee.update({ where: { id: managerId }, data: { designation: 'Manager' } });
                }

                updateData.managerId = managerId;
            }

            return tx.department.update({
                where: { id },
                data: updateData,
                include: { manager: managerInclude, _count: countInclude },
            });
        });
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'A department with this name already exists');
        }
        throw err;
    }
};

/**
 * Delete a department. Blocked while it still has employees, leads or services.
 */
export const deleteDepartmentService = async (id, access) => {
    requireFullScope(access, 'Only users who can manage every department can delete one');
    const department = await prisma.department.findUnique({
        where: { id },
        select: { id: true, name: true, _count: countInclude },
    });
    if (!department) throw httpError(404, 'Department not found');

    const { employees, leads, services } = department._count;
    if (employees > 0 || leads > 0 || services > 0) {
        throw httpError(
            409,
            `Cannot delete "${department.name}": it still has ${employees} employee(s), ${leads} lead(s) and ${services} service(s). Move or remove them first.`
        );
    }

    await prisma.department.delete({ where: { id } });
    return { id };
};