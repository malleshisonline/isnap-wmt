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

  let departmentDetails = null;

  const employee = await prisma.employee.findUnique({
    where: { userId: user.id },
    select: { departmentId: true },
  });

  if (employee) {
    departmentDetails = await prisma.department.findUnique({
      where: { id: employee.departmentId },
      select: { id: true, name: true },
    });
  }

  return { id, name, email: user.email, role, accountStatus, department: departmentDetails };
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
    },
  });

  const allowed = user?.accountStatus === "ACTIVE" && user.emailVerifiedAt;
  return allowed ? user : null;
};