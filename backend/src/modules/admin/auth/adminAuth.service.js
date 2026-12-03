import { prisma } from "../../../config/db.js";
import ApiError from "../../../utils/ApiError.js";
import { comparePassword } from "../../../utils/password.js";
import { signToken } from "../../../utils/jwt.js";
import { ROLES } from "../../../rbac/roles.js";

export const authenticateAdmin = async ({ email, password }) => {
  const admin = await prisma.admin.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      passwordHash: true,
      status: true,
      mustChangePassword: true,
    },
  });

  const passwordMatches = admin
    ? await comparePassword(password, admin.passwordHash)
    : false;
  console.log(email,password)
  if (!admin || !passwordMatches || admin.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid email or password");
  }

  await prisma.admin.update({
    where: { id: admin.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signToken({ id: admin.id, role: ROLES.ADMIN });

  return {
    accessToken: token,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      mustChangePassword: admin.mustChangePassword,
    },
  };
};