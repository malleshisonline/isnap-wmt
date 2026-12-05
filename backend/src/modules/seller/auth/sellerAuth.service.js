import { prisma } from "../../../config/db.js";
import ApiError from "../../../utils/ApiError.js";
import { comparePassword, hashPassword } from "../../../utils/password.js";
import {
  signPasswordResetToken,
  signToken,
  verifyToken,
} from "../../../utils/jwt.js";
import { ROLES } from "../../../rbac/roles.js";
import { sendSellerPasswordReset } from "../../../services/email/index.js";

const getIdentifier = (data = {}) => {
  const identifier = (
    data.email ||
    data.phone ||
    data.mobile ||
    data.identifier ||
    ""
  ).trim();
  return identifier.includes("@") ? identifier.toLowerCase() : identifier;
};

export const authenticateSeller = async (data) => {
  const identifier = getIdentifier(data);
  const seller = await prisma.seller.findFirst({
    where: {
      OR: [{ email: identifier }, { phone: identifier }],
    },
    select: {
      id: true,
      sellerName: true,
      email: true,
      phone: true,
      passwordHash: true,
      status: true,
      mustChangePassword: true,
      businessName: true,
    },
  });

  const passwordMatches = seller
    ? await comparePassword(data.password, seller.passwordHash)
    : false;

  if (!seller || !passwordMatches || seller.status !== "ACTIVE") {
    throw new ApiError(401, "Invalid email/mobile or password");
  }

  await prisma.seller.update({
    where: { id: seller.id },
    data: { lastLoginAt: new Date() },
  });

  const accessToken = signToken({ id: seller.id, role: ROLES.SELLER });

  return {
    accessToken,
    seller: {
      id: seller.id,
      sellerName: seller.sellerName,
      email: seller.email,
      phone: seller.phone,
      businessName: seller.businessName,
      mustChangePassword: seller.mustChangePassword,
    },
  };
};

export const requestSellerPasswordReset = async (data) => {
  const identifier = getIdentifier(data);
  const seller = await prisma.seller.findFirst({
    where: {
      OR: [{ email: identifier }, { phone: identifier }],
      status: "ACTIVE",
    },
    select: {
      id: true,
      sellerName: true,
      email: true,
      passwordHash: true,
    },
  });

  if (seller) {
    const token = signPasswordResetToken(seller.id, seller.passwordHash);
    try {
      await sendSellerPasswordReset({
        email: seller.email,
        sellerName: seller.sellerName,
        token,
      });
    } catch (err) {
      console.error("Seller password reset email failed:", err.message);
    }
  }

  return {
    message: "If an active seller account matches, a reset link has been sent",
  };
};

export const resetSellerPassword = async (data) => {
  let payload;
  try {
    payload = verifyToken(data.token);
  } catch {
    throw new ApiError(400, "Reset link is invalid or has expired");
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    payload.role !== ROLES.SELLER ||
    payload.purpose !== "PASSWORD_RESET" ||
    typeof payload.sub !== "string"
  ) {
    throw new ApiError(400, "Reset link is invalid");
  }

  const seller = await prisma.seller.findUnique({
    where: { id: payload.sub },
    select: { id: true, status: true, passwordHash: true },
  });

  if (
    !seller ||
    seller.status !== "ACTIVE" ||
    payload.passwordHash !== seller.passwordHash
  ) {
    throw new ApiError(400, "Reset link is invalid");
  }

  const password = data.password ?? data.newPassword;
  await prisma.seller.update({
    where: { id: seller.id },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: false,
    },
  });

  return { message: "Password reset successful" };
};
