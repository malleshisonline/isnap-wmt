// Business documents a seller uploads after onboarding, so the brand launch can start.
import crypto from "node:crypto";
import path from "node:path";
import { prisma } from "../../../config/db.js";
import { writeAudit } from "../../../core/audit.js";
import ApiError from "../../../utils/ApiError.js";
import { decrypt, encrypt } from "../../../utils/encryption.js";
import { deleteFileService, getPrivateFileUrl, uploadFileService } from "../../admin/uploads/uploads.service.js";
import { DOCUMENT_TYPES, DOCUMENTS, SERVICES_NEEDING_DOCUMENTS } from "./documents.config.js";

const LINK_SECONDS = 600;

const ORDER_NEEDING_DOCUMENTS = {
  status: "AGREED",
  items: { some: { service: { serviceCode: { in: SERVICES_NEEDING_DOCUMENTS } } } },
};

// Seller profiles that must upload documents, as a query filter. Same rule as isRequired().
export const NEEDS_DOCUMENTS = {
  onboarding: { status: "COMPLETED" },
  serviceOrders: { some: ORDER_NEEDING_DOCUMENTS },
};

const findProfile = async (userId) => {
  const profile = await prisma.sellerProfile.findUnique({
    where: { userId },
    select: {
      id: true,
      mobileNumber: true,
      contactEmail: true,
      panNumber: true,
      gstNumber: true,
      documents: true,
      bankAccount: { select: { holderName: true, accountLast4: true, ifsc: true } },
      onboarding: { select: { status: true } },
      serviceOrders: {
        where: ORDER_NEEDING_DOCUMENTS,
        select: { id: true },
        take: 1,
      },
    },
  });
  if (!profile) throw new ApiError(404, "Seller not found");
  return profile;
};

export const serviceNeedsDocuments = (serviceCode) => SERVICES_NEEDING_DOCUMENTS.includes(serviceCode);

const isRequired = (profile) => profile.onboarding?.status === "COMPLETED" && profile.serviceOrders.length > 0;

// What is uploaded and what is missing. Contains no file reference, link or bank detail.
const presentProgress = (profile) => {
  const items = DOCUMENT_TYPES.map((type) => {
    const document = profile.documents.find((row) => row.type === type);
    const { label, kinds } = DOCUMENTS[type];
    // The bank step needs both the typed details and the file
    const complete = !!document && (type !== "BANK_PROOF" || !!profile.bankAccount);
    return {
      type,
      label,
      complete,
      uploadedAt: document?.uploadedAt ?? null,
      proofKind: kinds?.[document?.proofKind] ?? null,
    };
  });
  const completed = items.filter((item) => item.complete).length;
  return { required: isRequired(profile), completed, total: items.length, allComplete: completed === items.length, items };
};

export const getDocumentProgress = async (userId) => presentProgress(await findProfile(userId));

// The seller's own page: progress plus their details and file names. Never a link to a file.
export async function getOwnDocuments(userId) {
  const profile = await findProfile(userId);
  const progress = presentProgress(profile);
  return {
    ...progress,
    items: progress.items.map((item) => ({
      ...item,
      kinds: Object.entries(DOCUMENTS[item.type].kinds ?? {}).map(([value, label]) => ({ value, label })),
      fileName: profile.documents.find((row) => row.type === item.type)?.fileName ?? null,
    })),
    details: {
      mobileNumber: profile.mobileNumber,
      contactEmail: profile.contactEmail,
      panNumber: profile.panNumber,
      gstNumber: profile.gstNumber,
    },
    bankAccount: profile.bankAccount,
  };
}

export async function assertCanUpload(userId) {
  const profile = await findProfile(userId);
  if (!isRequired(profile)) throw new ApiError(409, "Documents are not needed for your services");
  return profile;
}

// Checks the real start of the file, because the browser's file type can be faked
const looksLikeAllowedFile = ({ buffer }) =>
  buffer.subarray(0, 5).toString("latin1") === "%PDF-" ||
  buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
  buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));

const removeFile = ({ publicId, resourceType }) =>
  deleteFileService({ publicId, resourceType, isPrivate: true }).catch((err) =>
    console.error("Could not delete an old seller document:", err?.message),
  );

export async function uploadDocument(userId, type, proofKind, file) {
  const profile = await assertCanUpload(userId);
  const { kinds } = DOCUMENTS[type];
  if (kinds && !Object.hasOwn(kinds, proofKind ?? "")) throw new ApiError(400, "Choose which proof you are uploading");
  if (!file) throw new ApiError(400, "Choose a file to upload");
  if (!looksLikeAllowedFile(file)) throw new ApiError(400, "This file is not a valid JPG, PNG or PDF");

  // A new name each time, so a failed save can never replace the current file
  const uploaded = await uploadFileService({ type: "seller-document", file, publicId: crypto.randomUUID() });
  const data = {
    proofKind: kinds ? proofKind : null,
    publicId: uploaded.publicId,
    resourceType: uploaded.resourceType,
    format: uploaded.format,
    bytes: uploaded.bytes,
    fileName: path.basename(file.originalname).slice(0, 200),
    uploadedAt: new Date(),
  };

  let previous;
  try {
    previous = await prisma.$transaction(async (tx) => {
      const key = { sellerProfileId_type: { sellerProfileId: profile.id, type } };
      const current = await tx.sellerDocument.findUnique({ where: key });
      const saved = await tx.sellerDocument.upsert({
        where: key,
        create: { sellerProfileId: profile.id, type, ...data },
        update: data,
      });
      await writeAudit(tx, {
        actorId: userId,
        action: current ? "SELLER_DOCUMENT_REPLACED" : "SELLER_DOCUMENT_UPLOADED",
        entity: "SellerDocument",
        entityId: saved.id,
        after: { type, proofKind: data.proofKind },
      });
      return current;
    });
  } catch (err) {
    await removeFile(uploaded);
    throw err;
  }
  if (previous) await removeFile(previous);
  return getOwnDocuments(userId);
}

export async function saveBankAccount(userId, { holderName, accountNumber, ifsc }) {
  const profile = await assertCanUpload(userId);
  const data = {
    holderName,
    ifsc,
    accountNumberEncrypted: encrypt(accountNumber),
    accountLast4: accountNumber.slice(-4),
  };
  await prisma.$transaction(async (tx) => {
    const saved = await tx.sellerBankAccount.upsert({
      where: { sellerProfileId: profile.id },
      create: { sellerProfileId: profile.id, ...data },
      update: data,
    });
    await writeAudit(tx, {
      actorId: userId,
      action: "SELLER_BANK_ACCOUNT_SAVED",
      entity: "SellerBankAccount",
      entityId: saved.id,
      after: { accountLast4: data.accountLast4, ifsc },
    });
  });
  return getOwnDocuments(userId);
}

// For Admin, and for the employee working on the seller's launch task. The caller checks access.
// Every view is recorded, with the task it was opened from.
export async function getDocumentLink(userId, type, actorId, { taskId, download = false } = {}) {
  const document = await prisma.sellerDocument.findFirst({ where: { type, sellerProfile: { userId } } });
  if (!document) throw new ApiError(404, "This document is not uploaded yet");
  await writeAudit(prisma, {
    actorId,
    action: download ? "SELLER_DOCUMENT_DOWNLOADED" : "SELLER_DOCUMENT_VIEWED",
    entity: "SellerDocument",
    entityId: document.id,
    after: { type, ...(taskId && { taskId }) },
  });
  return { url: getPrivateFileUrl({ ...document, download, expiresInSeconds: LINK_SECONDS }), expiresInSeconds: LINK_SECONDS };
}

export async function getBankAccount(userId, actorId, { taskId } = {}) {
  const account = await prisma.sellerBankAccount.findFirst({ where: { sellerProfile: { userId } } });
  if (!account) throw new ApiError(404, "Bank details are not added yet");
  const accountNumber = decrypt(account.accountNumberEncrypted);
  await writeAudit(prisma, {
    actorId,
    action: "SELLER_BANK_ACCOUNT_VIEWED",
    entity: "SellerBankAccount",
    entityId: account.id,
    after: taskId ? { taskId } : undefined,
  });
  return { holderName: account.holderName, accountNumber, ifsc: account.ifsc };
}
