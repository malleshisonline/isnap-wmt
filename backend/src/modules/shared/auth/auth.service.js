import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db.js";

const httpError = (statusCode, message, details) =>
  Object.assign(new Error(message), { statusCode, details });

const PROFILE_BY_ROLE = {
  SELLER: "sellerProfile",
  EMPLOYEE: "employee",
  MANAGER: "employee",
};

export const loginService = async ({ email, password }) => {
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      sellerProfile: true,
      employee: true,
    },
  });

  // Same error for unknown users and wrong passwords.
  const passwordMatches =
    user?.passwordHash && (await bcrypt.compare(password, user.passwordHash));

  if (!passwordMatches) {
    throw httpError(401, "Invalid email or password.");
  }

  if (user.accountStatus !== "ACTIVE") {
    throw httpError(403, "Your account is not active.", {
      accountStatus: user.accountStatus,
    });
  }

  if (!user.emailVerifiedAt) {
    throw httpError(403, "Please verify your email before logging in.");
  }

  const hasProfile =
    user.role === "ADMIN" || Boolean(user[PROFILE_BY_ROLE[user.role]]);

  if (!hasProfile) {
    throw httpError(403, "Your account profile is not configured.");
  }

  const { id, name, role, accountStatus } = user;
 // Main added the department to the login response; ours already loads the employee,
  // so it costs one small query only for staff accounts.
  const departmentId = user.employee?.departmentId ?? null;
  const department = departmentId
    ? await prisma.department.findUnique({
        where: { id: departmentId },
        select: { id: true, name: true },
      })
    : null;

  return {
    user: {
      id,
      name,
      email: user.email,
      role,
      accountStatus,
      department,
      designation: user.employee?.designation ?? null,
      profilePhotoUrl: user.employee?.profilePhotoUrl ?? null,
      brandLogoUrl: user.sellerProfile?.businessLogoUrl ?? null,
    },
    // Same shape requireAuth puts on req.user, so the controller can work out permissions
    // without another database round trip. Never sent to the client as is.
    principal: {
      id,
      role,
      appRoleId: user.appRoleId,
      employeeId: user.employee?.id ?? null,
      departmentId,
    },
  };
};

// Returns null if the user may no longer stay logged in.
export const getCurrentUserService = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      accountStatus: true,
      emailVerifiedAt: true,
      employee: {
        select: {
          designation: true,
          profilePhotoUrl: true,
          department: { select: { id: true, name: true } },
        },
      },
      sellerProfile: { select: { businessLogoUrl: true } },
    },
  });

  const allowed = user?.accountStatus === "ACTIVE" && user.emailVerifiedAt;
  if (!allowed) return null;

  const { employee, sellerProfile, ...currentUser } = user;
  return {
    ...currentUser,
    department: employee?.department ?? null,
    designation: employee?.designation ?? null,
    profilePhotoUrl: employee?.profilePhotoUrl ?? null,
    brandLogoUrl: sellerProfile?.businessLogoUrl ?? null,
  };
};