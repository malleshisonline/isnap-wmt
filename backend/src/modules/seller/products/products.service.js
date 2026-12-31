// Product data files and image links that sellers send for their catalogue listing.
import crypto from "node:crypto";
import path from "node:path";
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import ApiError from "../../../utils/ApiError.js";
import { deleteFileService, getPrivateFileUrl, uploadFileService } from "../../admin/uploads/uploads.service.js";
import { SERVICES_NEEDING_PRODUCTS } from "./products.config.js";
import { checkProductFile } from "./products.file.js";

const LINK_SECONDS = 600;
const NOT_FOUND = "This submission was not found";

export const serviceNeedsProducts = (serviceCode) => SERVICES_NEEDING_PRODUCTS.includes(serviceCode);

const findProfile = async (userId) => {
  const profile = await prisma.sellerProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      onboarding: { select: { status: true } },
      serviceOrders: {
        where: { status: "AGREED", items: { some: { service: { serviceCode: { in: SERVICES_NEEDING_PRODUCTS } } } } },
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!profile) throw new ApiError(404, "Seller not found");
  return { id: profile.id, canSubmit: profile.onboarding?.status === "COMPLETED" && profile.serviceOrders.length > 0 };
};

export async function assertCanSubmit(userId) {
  const profile = await findProfile(userId);
  if (!profile.canSubmit) throw new ApiError(409, "Product listing is not part of your services");
  return profile;
}

// Newest first. Never a reference to the stored file.
export const listSubmissions = (userId) =>
  prisma.productSubmission.findMany({
    where: { sellerProfile: { userId }, removedAt: null },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, type: true, url: true, fileName: true, bytes: true, note: true, createdAt: true },
  });

export async function getOwnProducts(userId) {
  const [{ canSubmit }, items] = await Promise.all([findProfile(userId), listSubmissions(userId)]);
  return { canSubmit, items };
}

const save = (userId, sellerProfileId, data) =>
  prisma.$transaction(async (tx) => {
    const saved = await tx.productSubmission.create({ data: { sellerProfileId, ...data } });
    await writeAudit(tx, {
      actorId: userId,
      action: "PRODUCTS_SUBMITTED",
      entity: "ProductSubmission",
      entityId: saved.id,
      after: { type: data.type },
    });
  });

export async function submitLink(userId, { url, note }) {
  const { id } = await assertCanSubmit(userId);
  await save(userId, id, { type: "DRIVE_LINK", url: new URL(url).href, note: note ?? null });
  return getOwnProducts(userId);
}

// A downloaded file is named after this, so it keeps the seller's name plus something unique
const storedName = (fileName) => {
  const { name, ext } = path.parse(fileName);
  const safe = name.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "products";
  return `${safe}-${crypto.randomBytes(8).toString("hex")}${ext.toLowerCase()}`;
};

export async function submitFile(userId, file, { note }) {
  const { id } = await assertCanSubmit(userId);
  await checkProductFile(file);
  const fileName = path.basename(file.originalname).slice(-200);
  const { publicId, resourceType } = await uploadFileService({ type: "product-file", file, publicId: storedName(fileName) });
  try {
    await save(userId, id, { type: "FILE", publicId, fileName, bytes: file.buffer.length, note: note ?? null });
  } catch (err) {
    await deleteFileService({ publicId, resourceType, isPrivate: true }).catch((error) =>
      console.error("Could not delete an unsaved product file:", error?.message),
    );
    throw err;
  }
  return getOwnProducts(userId);
}

// Hidden, not deleted: our team may already have worked with it
export async function removeSubmission(userId, id) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.productSubmission.updateMany({
      where: { id, removedAt: null, sellerProfile: { userId } },
      data: { removedAt: new Date() },
    });
    if (!count) throw new ApiError(404, NOT_FOUND);
    await writeAudit(tx, { actorId: userId, action: "PRODUCTS_REMOVED", entity: "ProductSubmission", entityId: id });
  });
  return getOwnProducts(userId);
}

// For the seller, and for the employee working on their listing task. The caller checks access.
export async function getFileLink(userId, id, actorId, { taskId } = {}) {
  const file = await prisma.productSubmission.findFirst({
    where: { id, type: "FILE", removedAt: null, sellerProfile: { userId } },
  });
  if (!file) throw new ApiError(404, NOT_FOUND);
  await writeAudit(prisma, {
    actorId,
    action: "PRODUCT_FILE_DOWNLOADED",
    entity: "ProductSubmission",
    entityId: id,
    after: taskId ? { taskId } : undefined,
  });
  return {
    url: getPrivateFileUrl({ publicId: file.publicId, resourceType: "raw", download: true, expiresInSeconds: LINK_SECONDS }),
    expiresInSeconds: LINK_SECONDS,
  };
}
