import crypto from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../../config/db.js";
import { env } from "../../../config/env.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { decrypt, encrypt } from "../../../utils/encryption.js";
import { deleteFileService, uploadFileService } from "../../admin/uploads/uploads.service.js";
import { DOCUMENT_TYPES, SERVICES_NEEDING_DOCUMENTS } from "./documents.config.js";
import { remindMissingDocuments } from "./documents.reminders.js";

vi.mock("express-rate-limit", () => ({ default: () => (req, res, next) => next(), rateLimit: () => (req, res, next) => next() }));
// No test file ever reaches Cloudinary
vi.mock("../../admin/uploads/uploads.service.js", async (original) => ({
  ...(await original()),
  uploadFileService: vi.fn(),
  deleteFileService: vi.fn(async () => ({})),
  getPrivateFileUrl: vi.fn(({ publicId }) => `https://files.test/${publicId}`),
}));

const URL = `${api}/seller-portal/documents`;
const tag = crypto.randomBytes(4).toString("hex");
const code = `LAUNCH_${tag}`;
const PDF = Buffer.from("%PDF-1.4 test");
const bank = { holderName: "SK Fashions", accountNumber: "123456789012", ifsc: "hdfc0001234" };
const users = [];
const ids = {};
let seller, other, admin;

const upload = (agent, type, fields = {}, file = PDF, name = "file.pdf", contentType = "application/pdf") => {
  const req = agent.post(`${URL}/${type}`);
  for (const [key, value] of Object.entries(fields)) req.field(key, value);
  return req.attach("file", file, { filename: name, contentType });
};
const clear = async () => {
  await prisma.sellerDocument.deleteMany({ where: { sellerProfileId: { in: ids.profiles } } });
  await prisma.sellerBankAccount.deleteMany({ where: { sellerProfileId: { in: ids.profiles } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.notification.deleteMany({ where: { userId: { in: users } } });
};

beforeAll(async () => {
  env.dataEncryptionKey = "ab".repeat(32);
  SERVICES_NEEDING_DOCUMENTS.push(code); // its own service, so the real catalog is not touched
  const [s, o, a] = [
    await makeUser({ name: "Docs", role: "SELLER", tag, track: users }),
    await makeUser({ name: "NoLaunch", role: "SELLER", tag, track: users }),
    await makeUser({ name: "DocAdmin", role: "ADMIN", tag, track: users }),
  ];
  ids.seller = s.id;
  const makeProfile = (user) => prisma.sellerProfile.create({
    data: {
      userId: user.id, sellerName: "Docs", mobileNumber: "9876543210", contactEmail: user.email, panNumber: "ABCDE1234F",
      onboarding: { create: { createdById: user.id, status: "COMPLETED", completedAt: new Date() } },
    },
  });
  const profile = await makeProfile(s);
  ids.profile = profile.id;
  ids.profiles = [profile.id, (await makeProfile(o)).id];
  ids.group = (await prisma.serviceGroup.create({ data: { name: `Docs group ${tag}` } })).id;
  ids.department = (await prisma.department.create({ data: { name: `Docs dept ${tag}` } })).id;
  const service = await prisma.service.create({
    data: {
      name: `Launch ${tag}`, serviceCode: code, groupId: ids.group, departmentId: ids.department,
      pricingPlans: { create: [{ code: "P", name: "P", basis: "FLAT", billingCycle: "MONTHLY" }] },
    },
    include: { pricingPlans: true },
  });
  ids.service = service.id;
  ids.order = (await prisma.serviceOrder.create({
    data: { sellerProfileId: profile.id, status: "AGREED", items: { create: { serviceId: service.id, planId: service.pricingPlans[0].id } } },
  })).id;
  [seller, other, admin] = await Promise.all([s, o, a].map(loginAs));
});

beforeEach(async () => {
  await clear();
  vi.clearAllMocks();
  uploadFileService.mockImplementation(async ({ file, publicId }) => ({
    publicId, resourceType: "image", format: "pdf", bytes: file.buffer.length,
  }));
});

afterAll(async () => {
  await clear();
  await prisma.serviceOrder.deleteMany({ where: { id: ids.order } });
  await prisma.pricingPlan.deleteMany({ where: { serviceId: ids.service } });
  await prisma.service.deleteMany({ where: { id: ids.service } });
  await prisma.serviceGroup.deleteMany({ where: { id: ids.group } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.sellerOnboarding.deleteMany({ where: { sellerProfileId: { in: ids.profiles } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("seller documents", () => {
  it("is complete only when all five are uploaded and bank details are saved", async () => {
    const start = (await seller.get(URL)).body.data;
    expect(start).toMatchObject({ required: true, completed: 0, total: 5, details: { panNumber: "ABCDE1234F" } });

    for (const [type, fields] of [
      ["PAN_CARD"], ["GST_CERTIFICATE"], ["BANK_PROOF"],
      ["ADDRESS_PROOF", { proofKind: "RENT_AGREEMENT" }], ["IDENTITY_PROOF", { proofKind: "PASSPORT" }],
    ]) expect((await upload(seller, type, fields)).status).toBe(201);

    expect((await seller.get(URL)).body.data).toMatchObject({ completed: 4, allComplete: false }); // cheque without details
    const res = await seller.put(`${URL}/bank-account`).send(bank);
    expect(res.body.data).toMatchObject({ completed: 5, allComplete: true });
  });

  it("never sends the seller a file reference or the full account number", async () => {
    await upload(seller, "IDENTITY_PROOF", { proofKind: "AADHAAR" });
    await seller.put(`${URL}/bank-account`).send(bank);
    const text = JSON.stringify((await seller.get(URL)).body);
    const { publicId } = await prisma.sellerDocument.findFirst({ where: { sellerProfileId: ids.profile } });
    expect(text).not.toContain(publicId);
    expect(text).not.toContain(bank.accountNumber);
    expect(text).toContain("9012");
  });

  it("keeps one file per type and removes the replaced one", async () => {
    await upload(seller, "PAN_CARD");
    const first = await prisma.sellerDocument.findFirst({ where: { sellerProfileId: ids.profile } });
    await upload(seller, "PAN_CARD", {}, PDF, "new.pdf");
    const rows = await prisma.sellerDocument.findMany({ where: { sellerProfileId: ids.profile } });
    expect(rows).toHaveLength(1);
    expect(rows[0].fileName).toBe("new.pdf");
    expect(deleteFileService).toHaveBeenCalledExactlyOnceWith({ publicId: first.publicId, resourceType: "image", isPrivate: true });
  });

  it("rejects wrong files, a missing proof type and an unknown document", async () => {
    expect((await upload(seller, "PAN_CARD", {}, Buffer.from("hello"), "a.txt", "text/plain")).status).toBe(400);
    expect((await upload(seller, "PAN_CARD", {}, Buffer.from("MZ not a pdf"))).status).toBe(400);
    expect((await upload(seller, "PAN_CARD", {}, Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]))).status).toBe(413);
    expect((await upload(seller, "ADDRESS_PROOF")).status).toBe(400);
    expect((await upload(seller, "IDENTITY_PROOF", { proofKind: "RENT_AGREEMENT" })).status).toBe(400);
    expect((await seller.post(`${URL}/PAN_CARD`)).status).toBe(400);
    expect((await seller.post(`${URL}/SELFIE`)).status).toBe(400);
    expect(uploadFileService).not.toHaveBeenCalled();
  });

  it("does not ask sellers who did not buy the launch service", async () => {
    expect((await other.get(URL)).body.data.required).toBe(false);
    expect((await upload(other, "PAN_CARD")).status).toBe(409);
    expect((await other.put(`${URL}/bank-account`).send(bank)).status).toBe(409);
  });

  it("checks bank details and stores the account number encrypted", async () => {
    expect((await seller.put(`${URL}/bank-account`).send({ ...bank, ifsc: "HDFC1001234" })).status).toBe(400);
    expect((await seller.put(`${URL}/bank-account`).send({ ...bank, accountNumber: "12ab" })).status).toBe(400);
    await seller.put(`${URL}/bank-account`).send(bank);
    const row = await prisma.sellerBankAccount.findUnique({ where: { sellerProfileId: ids.profile } });
    expect(row.accountNumberEncrypted).not.toContain(bank.accountNumber);
    expect(row).toMatchObject({ accountLast4: "9012", ifsc: "HDFC0001234" });
  });
});

describe("admin view", () => {
  const base = () => `${api}/sellers/${ids.seller}/documents`;

  it("shows progress, opens a file and bank details, and records each view", async () => {
    await upload(seller, "PAN_CARD");
    await seller.put(`${URL}/bank-account`).send(bank);
    expect((await admin.get(base())).body.data).toMatchObject({ completed: 1, total: 5 });

    const { publicId } = await prisma.sellerDocument.findFirst({ where: { sellerProfileId: ids.profile } });
    expect((await admin.get(`${base()}/PAN_CARD/link`)).body.data.url).toBe(`https://files.test/${publicId}`);
    expect((await admin.get(`${base()}/bank-account`)).body.data.accountNumber).toBe(bank.accountNumber);
    expect((await admin.get(`${base()}/GST_CERTIFICATE/link`)).status).toBe(404);

    const logs = await prisma.auditLog.findMany({ where: { actorId: { in: users } } });
    const actions = logs.map((log) => log.action);
    expect(actions).toEqual(expect.arrayContaining(["SELLER_DOCUMENT_VIEWED", "SELLER_BANK_ACCOUNT_VIEWED"]));
    expect(JSON.stringify(logs)).not.toContain(bank.accountNumber);
  });
});

describe("reminders", () => {
  // Limited to the test sellers, so real sellers in this database get nothing
  const run = (time) => remindMissingDocuments(new Date(`${time}+05:30`), { id: { in: ids.profiles } });
  const sent = () => prisma.notification.findMany({ where: { userId: { in: users } }, orderBy: { createdAt: "asc" } });

  it("are sent once a day after 9:00, only to the seller who needs documents, until all are uploaded", async () => {
    expect(await run("2027-01-05T08:59:00")).toBe(0);
    await prisma.sellerDocument.createMany({
      data: ["PAN_CARD", "BANK_PROOF"].map((type) => ({ sellerProfileId: ids.profile, type, publicId: type, resourceType: "image", format: "pdf", fileName: "a.pdf", bytes: 1 })),
    });
    await Promise.all([run("2027-01-05T09:00:00"), run("2027-01-05T09:00:00")]);
    await run("2027-01-05T18:00:00");
    await run("2027-01-06T09:00:00");

    const list = await sent();
    expect(list).toHaveLength(2);
    // The cheque alone does not complete the bank step
    expect(list[0]).toMatchObject({ userId: ids.seller, path: "documents", body: expect.stringContaining("4 of 5") });
    expect(list.map((item) => !!item.readAt)).toEqual([true, false]); // yesterday's no longer counts as unread

    await prisma.sellerBankAccount.create({ data: { sellerProfileId: ids.profile, holderName: "S", accountNumberEncrypted: "x", accountLast4: "0000", ifsc: "HDFC0001234" } });
    await prisma.sellerDocument.createMany({
      data: DOCUMENT_TYPES.map((type) => ({ sellerProfileId: ids.profile, type, publicId: type, resourceType: "image", format: "pdf", fileName: "a.pdf", bytes: 1 })),
      skipDuplicates: true,
    });
    expect(await run("2027-01-07T09:00:00")).toBe(0);
  });
});

describe("encryption", () => {
  it("reads back what it wrote and refuses changed data", () => {
    const value = encrypt("123456789012");
    expect(decrypt(value)).toBe("123456789012");
    expect(encrypt("123456789012")).not.toBe(value);
    const [iv, authTag] = value.split(".");
    expect(() => decrypt([iv, authTag, Buffer.from("999999999999").toString("base64")].join("."))).toThrow();
  });
});
