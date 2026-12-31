import crypto from 'node:crypto';
import { Role, AccountStatus } from '@prisma/client';
// Adjust this path if your employees folder sits at a different depth
import { prisma } from '../../../../config/db.js';
// Adjust if your uploads module lives elsewhere
import { getPrivateFileUrl, deleteFileService } from '../../uploads/uploads.service.js';
import sendInvitationEmail from '../../../../services/email.service.js';
import { buildInvitationUrl } from '../../../../services/user.service.js';
import { scopeFor } from '../../../../core/scope.js';
import { assertNoOpenTasks } from '../../tasks/open-tasks.js';
import { assertNoAdminOnlyFields, assertOwnDepartment, isAdmin } from '../teams.access.js';

// OWN = the user's own employee record, DEPARTMENT = their department's employees.
const employeeScope = ({ user, scope }) =>
    scopeFor(user, scope, { ownerField: 'id', departmentField: 'departmentId' });

const httpError = (statusCode, message) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

const DESIGNATION = { EMPLOYEE: 'Employee', MANAGER: 'Manager' };
const INVITE_TTL_MS = 48 * 60 * 60 * 1000; // 48 hours

// "Manager" designation -> MANAGER role, "Employee" -> EMPLOYEE role
const roleFor = (designation) =>
    designation === DESIGNATION.MANAGER ? Role.MANAGER : Role.EMPLOYEE;

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

const employeeSelect = {
    id: true,
    employeeCode: true,
    designation: true,
    gender: true,
    mobileNumber: true,
    profilePhotoUrl: true,
    profilePhotoPublicId: true,
    addressProofType: true,
    addressProofPublicId: true,
    addressProofFormat: true,
    addressProofResourceType: true,
    departmentId: true,
    createdAt: true,
    updatedAt: true,
    user: {
        select: { id: true, name: true, email: true, role: true, accountStatus: true },
    },
    department: { select: { id: true, name: true } },
    managedDepartment: { select: { id: true, name: true } },
};

// Flat shape for the frontend
// withProofLink: true creates a short-lived download link for the private address proof.
// Lists leave it off (hasAddressProof only); single-employee responses turn it on.
// ID proofs are Admin-only (CLAUDE.md §6): other roles never get the type, flag or link.
const stripProof = ({ addressProofType, hasAddressProof, addressProofUrl, ...rest }) => rest;

const toDto = (e, access, options) => {
    const dto = toEmployeeDto(e, isAdmin(access) ? options : {});
    return isAdmin(access) ? dto : stripProof(dto);
};

const toEmployeeDto = (e, { withProofLink = false } = {}) => ({
    id: e.id,
    userId: e.user.id,
    employeeId: e.employeeCode,
    fullName: e.user.name,
    email: e.user.email,
    mobileNumber: e.mobileNumber,
    gender: e.gender,
    designation: e.designation,
    role: e.user.role,
    status: e.user.accountStatus,
    department: e.department,
    managesDepartment: e.managedDepartment,
    profilePhotoUrl: e.profilePhotoUrl,
    addressProofType: e.addressProofType,
    hasAddressProof: Boolean(e.addressProofPublicId),
    addressProofUrl:
        withProofLink && e.addressProofPublicId
            ? getPrivateFileUrl({
                publicId: e.addressProofPublicId,
                format: e.addressProofFormat,
                resourceType: e.addressProofResourceType ?? 'image',
            })
            : null,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
});

// Sends the "set your password" invite, with the same link builder sellers use.
// The raw token is never logged: anyone holding it can set this user's password.
const sendInviteEmail = ({ to, name, token }) =>
    sendInvitationEmail({ email: to, name, invitationUrl: buildInvitationUrl(token) });

/**
 * Create an employee: a User (login account, status INVITED) plus an Employee
 * profile, in one transaction, then email an invite.
 * designation "Manager" also makes them the department's manager, but only if
 * that department has no manager yet.
 */
export const createEmployeeService = async (data, access) => {
    const {
        fullName,
        employeeId: employeeCode,
        email,
        mobileNumber,
        gender,
        designation,
        departmentId,
        profilePhotoUrl,
        profilePhotoPublicId,
        addressProofType,
        addressProofPublicId,
        addressProofFormat,
        addressProofResourceType,
        status,
    } = data;

    assertOwnDepartment(departmentId, access, 'You can only add team members to your own department');
    assertNoAdminOnlyFields(data, access, { currentDesignation: DESIGNATION.EMPLOYEE });

    const [emailTaken, codeTaken, department] = await Promise.all([
        prisma.user.findUnique({ where: { email }, select: { id: true } }),
        prisma.employee.findUnique({ where: { employeeCode }, select: { id: true } }),
        prisma.department.findUnique({
            where: { id: departmentId },
            select: { id: true, name: true, managerId: true },
        }),
    ]);

    if (emailTaken) throw httpError(409, 'A user with this email already exists');
    if (codeTaken) throw httpError(409, 'This employee ID is already in use');
    if (!department) throw httpError(404, 'Department not found');
    if (designation === DESIGNATION.MANAGER && department.managerId) {
        throw httpError(
            409,
            `"${department.name}" already has a manager. Change the manager from the department screen first.`
        );
    }

    // No password yet, so the account is INVITED (unless created as suspended)
    const accountStatus = status === 'SUSPENDED' ? AccountStatus.SUSPENDED : AccountStatus.INVITED;

    let inviteToken = null;

    try {
        const created = await prisma.$transaction(async (tx) => {
            const user = await tx.user.create({
                data: {
                    name: fullName,
                    email,
                    role: roleFor(designation),
                    accountStatus,
                    employee: {
                        create: {
                            employeeCode,
                            designation,
                            departmentId,
                            mobileNumber,
                            gender: gender ?? null,
                            profilePhotoUrl: profilePhotoUrl ?? null,
                            profilePhotoPublicId: profilePhotoPublicId ?? null,
                            addressProofType: addressProofType ?? null,
                            addressProofPublicId: addressProofPublicId ?? null,
                            addressProofFormat: addressProofFormat ?? null,
                            addressProofResourceType: addressProofResourceType ?? null,
                        },
                    },
                },
                include: { employee: { select: { id: true } } },
            });

            if (designation === DESIGNATION.MANAGER) {
                // Only claims the seat if it is still empty (guards against a race)
                const claimed = await tx.department.updateMany({
                    where: { id: departmentId, managerId: null },
                    data: { managerId: user.employee.id },
                });
                if (claimed.count === 0) {
                    throw httpError(
                        409,
                        `"${department.name}" already has a manager. Change the manager from the department screen first.`
                    );
                }
            }

            if (accountStatus === AccountStatus.INVITED) {
                inviteToken = crypto.randomBytes(32).toString('hex');
                await tx.emailVerificationToken.create({
                    data: {
                        userId: user.id,
                        tokenHash: sha256(inviteToken),
                        expiresAt: new Date(Date.now() + INVITE_TTL_MS),
                    },
                });
            }

            return { employeeRowId: user.employee.id, userId: user.id };
        });

        // Email failure must not undo the created employee
        if (inviteToken) {
            try {
                await sendInviteEmail({ to: email, name: fullName, token: inviteToken });
            } catch (mailError) {
                console.error('Failed to send employee invite email:', mailError);
            }
        }

        return getEmployeeByIdService(created.employeeRowId, access);
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'Email or employee ID already exists');
        }
        throw err;
    }
};

/**
 * List employees with search, filters and pagination.
 * search matches name, email, employee ID and mobile number.
 */
export const getAllEmployeesService = async (
    { search, departmentId, designation, status, page = 1, limit = 10 } = {},
    access,
) => {
    const conditions = [employeeScope(access)];

    if (departmentId) conditions.push({ departmentId });
    if (designation) conditions.push({ designation });
    if (status) conditions.push({ user: { accountStatus: status } });
    if (search) {
        conditions.push({
            OR: [
                { employeeCode: { contains: search, mode: 'insensitive' } },
                { mobileNumber: { contains: search } },
                { user: { name: { contains: search, mode: 'insensitive' } } },
                { user: { email: { contains: search, mode: 'insensitive' } } },
            ],
        });
    }

    const where = { AND: conditions };

    const [total, employees] = await prisma.$transaction([
        prisma.employee.count({ where }),
        prisma.employee.findMany({
            where,
            select: employeeSelect,
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
        }),
    ]);

    return {
        employees: employees.map((e) => toDto(e, access)),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
};

/**
 * Get one employee by Employee.id.
 */
// Out-of-scope employees return 404 so their existence doesn't leak.
export const getEmployeeByIdService = async (id, access) => {
    const employee = await prisma.employee.findFirst({
        where: { AND: [{ id }, employeeScope(access)] },
        select: employeeSelect,
    });
    if (!employee) throw httpError(404, 'Employee not found');
    return toDto(employee, access, { withProofLink: true });
};

/**
 * Update an employee. Send only the fields that changed.
 * Rules:
 *  - email and employee ID stay unique
 *  - designation "Manager" makes them their department's manager (only if it has none)
 *  - designation "Employee" on a current manager clears the department's manager
 *  - a department's manager cannot be moved to another department; change the
 *    manager (or set designation to Employee in the same request) first
 */
export const updateEmployeeService = async (id, data, access) => {
    const existing = await prisma.employee.findFirst({
        where: { AND: [{ id }, employeeScope(access)] },
        select: {
            id: true,
            userId: true,
            employeeCode: true,
            departmentId: true,
            designation: true,
            profilePhotoPublicId: true,
            addressProofPublicId: true,
            addressProofResourceType: true,
            user: { select: { email: true } },
            managedDepartment: { select: { id: true, name: true } },
        },
    });
    if (!existing) throw httpError(404, 'Employee not found');

    assertNoAdminOnlyFields(data, access, { currentDesignation: existing.designation });
    if (data.departmentId !== undefined) {
        assertOwnDepartment(data.departmentId, access, 'You can only move team members within your own department');
    }

    const {
        fullName,
        employeeId: employeeCode,
        email,
        mobileNumber,
        gender,
        designation,
        departmentId,
        profilePhotoUrl,
        profilePhotoPublicId,
        addressProofType,
        addressProofPublicId,
        addressProofFormat,
        addressProofResourceType,
    } = data;

    if (email && email !== existing.user.email) {
        const taken = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        if (taken) throw httpError(409, 'A user with this email already exists');
    }

    if (employeeCode && employeeCode !== existing.employeeCode) {
        const taken = await prisma.employee.findUnique({
            where: { employeeCode },
            select: { id: true },
        });
        if (taken) throw httpError(409, 'This employee ID is already in use');
    }

    const manages = existing.managedDepartment;
    const demote = designation === DESIGNATION.EMPLOYEE && Boolean(manages);
    const promote = designation === DESIGNATION.MANAGER && !manages;
    const movingTo = departmentId && departmentId !== existing.departmentId ? departmentId : null;

    if (movingTo) {
        const target = await prisma.department.findUnique({
            where: { id: movingTo },
            select: { id: true },
        });
        if (!target) throw httpError(404, 'Department not found');
        if (manages && !demote) {
            throw httpError(
                409,
                `This employee manages "${manages.name}". Change that department's manager before moving them.`
            );
        }
    }

    const targetDepartmentId = movingTo ?? existing.departmentId;

    if (promote) {
        const targetDepartment = await prisma.department.findUnique({
            where: { id: targetDepartmentId },
            select: { name: true, managerId: true },
        });
        if (targetDepartment.managerId) {
            throw httpError(
                409,
                `"${targetDepartment.name}" already has a manager. Change the manager from the department screen first.`
            );
        }
    }

    try {
        const updated = await prisma.$transaction(async (tx) => {
            if (movingTo) await assertNoOpenTasks(tx, [id], movingTo);
            const userData = {};
            if (fullName) userData.name = fullName;
            if (email) userData.email = email;
            if (designation) userData.role = roleFor(designation);
            if (Object.keys(userData).length) {
                await tx.user.update({ where: { id: existing.userId }, data: userData });
            }

            if (demote) {
                await tx.department.update({
                    where: { id: manages.id },
                    data: { managerId: null },
                });
            }

            await tx.employee.update({
                where: { id },
                data: {
                    employeeCode,
                    designation,
                    departmentId: movingTo ?? undefined,
                    mobileNumber,
                    gender,
                    profilePhotoUrl,
                    profilePhotoPublicId,
                    addressProofType,
                    addressProofPublicId,
                    addressProofFormat,
                    addressProofResourceType,
                },
            });

            if (promote) {
                const claimed = await tx.department.updateMany({
                    where: { id: targetDepartmentId, managerId: null },
                    data: { managerId: id },
                });
                if (claimed.count === 0) {
                    throw httpError(409, 'This department already has a manager');
                }
            }

            return tx.employee.findUnique({ where: { id }, select: employeeSelect });
        });

        // Delete replaced or cleared files from Cloudinary. This runs only after the
        // database change succeeded, so a failed update never loses a file it still points to.
        const staleFiles = [];
        if (
            profilePhotoPublicId !== undefined &&
            existing.profilePhotoPublicId &&
            existing.profilePhotoPublicId !== profilePhotoPublicId
        ) {
            staleFiles.push({
                publicId: existing.profilePhotoPublicId,
                resourceType: 'image',
                isPrivate: false,
            });
        }
        if (
            addressProofPublicId !== undefined &&
            existing.addressProofPublicId &&
            existing.addressProofPublicId !== addressProofPublicId
        ) {
            staleFiles.push({
                publicId: existing.addressProofPublicId,
                resourceType: existing.addressProofResourceType ?? 'image',
                isPrivate: true,
            });
        }
        const cleanup = await Promise.allSettled(staleFiles.map((file) => deleteFileService(file)));
        cleanup.forEach((r) => {
            if (r.status === 'rejected') console.error('Failed to delete old Cloudinary file:', r.reason);
        });

        return toDto(updated, access, { withProofLink: true });
    } catch (err) {
        if (err.code === 'P2002') {
            throw httpError(409, 'Email or employee ID already exists');
        }
        throw err;
    }
};

/**
 * Activate or suspend an employee.
 * INVITED employees become ACTIVE when they accept the invite, so ACTIVE cannot
 * be forced until a password exists.
 */
export const updateEmployeeStatusService = async (id, status, access) => {
    const employee = await prisma.employee.findFirst({
        where: { AND: [{ id }, employeeScope(access)] },
        select: { userId: true, user: { select: { passwordHash: true } } },
    });
    if (!employee) throw httpError(404, 'Employee not found');

    if (status === AccountStatus.ACTIVE && !employee.user.passwordHash) {
        throw httpError(
            400,
            'This employee has not set a password yet. They become active after accepting the invite.'
        );
    }

    await prisma.user.update({
        where: { id: employee.userId },
        data: { accountStatus: status },
    });

    return getEmployeeByIdService(id, access);
};