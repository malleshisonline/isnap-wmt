// What logged-in users can see and change about their own account, for every account type.
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import ApiError from "../../../utils/ApiError.js";
import { deleteFileService, uploadFileService } from "../../admin/uploads/uploads.service.js";

// Admin has neither an employee nor a seller record, so no photo and no mobile number
const PHOTOS = {
  EMPLOYEE: { uploadType: "profile-photo", model: "employee", url: "profilePhotoUrl", publicId: "profilePhotoPublicId" },
  MANAGER: { uploadType: "profile-photo", model: "employee", url: "profilePhotoUrl", publicId: "profilePhotoPublicId" },
  SELLER: { uploadType: "business-logo", model: "sellerProfile", url: "businessLogoUrl", publicId: "businessLogoPublicId" },
};

export const photoUploadType = (role) => PHOTOS[role]?.uploadType ?? null;

export async function getProfile(userId) {
  const { employee, sellerProfile, ...user } = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      name: true, email: true, role: true,
      employee: {
        select: {
          mobileNumber: true, gender: true, employeeCode: true, designation: true, profilePhotoUrl: true,
          department: { select: { name: true } },
        },
      },
      sellerProfile: {
        select: {
          mobileNumber: true, spocName: true, spocMobileNumber: true, businessLogoUrl: true,
          businessName: true, businessType: true, gstNumber: true, panNumber: true,
          address: true, city: true, state: true, pincode: true,
        },
      },
    },
  });
  const profile = { ...user, canChangePhoto: !!(employee || sellerProfile), photoUrl: null };
  if (employee) {
    const { profilePhotoUrl, department, ...rest } = employee;
    return { ...profile, ...rest, photoUrl: profilePhotoUrl, department: department.name };
  }
  if (sellerProfile) {
    const { businessLogoUrl, ...rest } = sellerProfile;
    return { ...profile, ...rest, photoUrl: businessLogoUrl };
  }
  return profile;
}

export async function updateProfile({ id, role }, { name, ...details }) {
  const before = await getProfile(id);
  const relation =
    role === "SELLER"
      // The seller's name is also kept on the profile, which emails and lists use
      ? { sellerProfile: { update: { sellerName: name, ...details } } }
      : role !== "ADMIN" && { employee: { update: details } };

  const changes = Object.entries({ name, ...details }).filter(([key, value]) => before[key] !== value);
  if (changes.length) {
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id }, data: { name, ...relation } });
      await writeAudit(tx, {
        actorId: id,
        action: "PROFILE_UPDATED",
        entity: "User",
        entityId: id,
        before: Object.fromEntries(changes.map(([key]) => [key, before[key]])),
        after: Object.fromEntries(changes),
      });
    });
  }
  return getProfile(id);
}

const removeFile = (publicId) =>
  deleteFileService({ publicId }).catch((err) => console.error("Could not delete an old profile photo:", err?.message));

// file = null removes the photo
export async function savePhoto({ id, role }, file) {
  const photo = PHOTOS[role];
  if (!photo) throw new ApiError(409, "Admin accounts have no profile photo");

  const uploaded = file && (await uploadFileService({ type: photo.uploadType, file }));
  let previous;
  try {
    previous = await prisma[photo.model].findUniqueOrThrow({ where: { userId: id }, select: { [photo.publicId]: true } });
    await prisma[photo.model].update({
      where: { userId: id },
      data: { [photo.url]: uploaded?.url ?? null, [photo.publicId]: uploaded?.publicId ?? null },
    });
  } catch (err) {
    if (uploaded) await removeFile(uploaded.publicId);
    throw err;
  }
  // Only after the save, so a failed save never loses the photo that is still in use
  if (previous[photo.publicId]) await removeFile(previous[photo.publicId]);
  return getProfile(id);
}

export async function changePassword(userId, sessionId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { passwordHash: true } });
  // 400 and not 401: the user is still logged in
  if (!user.passwordHash || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(400, "Your current password is not correct");
  }
  const passwordHash = await bcrypt.hash(newPassword, 12);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.passwordResetToken.updateMany({ where: { userId, usedAt: null }, data: { usedAt: new Date() } });
    // Logs out every other device, so someone who knew the old password loses access
    await tx.$executeRaw`DELETE FROM "user_sessions" WHERE sess->>'userId' = ${userId} AND sid <> ${sessionId}`;
    await writeAudit(tx, { actorId: userId, action: "PASSWORD_CHANGED", entity: "User", entityId: userId });
  });
}
