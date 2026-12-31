import crypto from "node:crypto";
import ExcelJS from "exceljs";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser } from "../../../test/helpers.js";
import { uploadFileService } from "../../admin/uploads/uploads.service.js";
import { SERVICES_NEEDING_PRODUCTS } from "./products.config.js";
import { productLinkSchema } from "./products.validation.js";

vi.mock("express-rate-limit", () => ({ default: () => (req, res, next) => next(), rateLimit: () => (req, res, next) => next() }));
// No test file ever reaches Cloudinary
vi.mock("../../admin/uploads/uploads.service.js", async (original) => ({
  ...(await original()),
  uploadFileService: vi.fn(),
  deleteFileService: vi.fn(async () => ({})),
  getPrivateFileUrl: vi.fn(({ publicId }) => `https://files.test/${publicId}`),
}));

const URL = `${api}/seller-portal/products`;
const tag = crypto.randomBytes(4).toString("hex");
const code = `LISTING_${tag}`;
const DRIVE = "https://drive.google.com/drive/folders/1AbCdEfGhIjKlMn";
const CSV = "name,price\nShirt,499\nJeans,999\n";
const users = [];
const ids = {};
let seller, other;

const upload = (agent, content, name = "products.csv", contentType = "text/csv") =>
  agent.post(`${URL}/file`).field("note", "Summer range").attach("file", Buffer.from(content), { filename: name, contentType });
const clear = () => prisma.productSubmission.deleteMany({ where: { sellerProfileId: { in: ids.profiles } } });

beforeAll(async () => {
  SERVICES_NEEDING_PRODUCTS.push(code); // its own service, so the real catalog is not touched
  const accounts = [
    await makeUser({ name: "Lister", role: "SELLER", tag, track: users }),
    await makeUser({ name: "NoListing", role: "SELLER", tag, track: users }),
  ];
  ids.profiles = [];
  for (const user of accounts) {
    ids.profiles.push((await prisma.sellerProfile.create({
      data: {
        userId: user.id, sellerName: "Lister", mobileNumber: "9876543210", contactEmail: user.email,
        onboarding: { create: { createdById: user.id, status: "COMPLETED", completedAt: new Date() } },
      },
    })).id);
  }
  ids.group = (await prisma.serviceGroup.create({ data: { name: `Products ${tag}` } })).id;
  ids.department = (await prisma.department.create({ data: { name: `Products ${tag}` } })).id;
  const service = await prisma.service.create({
    data: {
      name: `Listing ${tag}`, serviceCode: code, groupId: ids.group, departmentId: ids.department,
      pricingPlans: { create: [{ code: "P", name: "P", basis: "FLAT", billingCycle: "ONE_TIME" }] },
    },
    include: { pricingPlans: true },
  });
  ids.service = service.id;
  ids.order = (await prisma.serviceOrder.create({
    data: { sellerProfileId: ids.profiles[0], status: "AGREED", items: { create: { serviceId: service.id, planId: service.pricingPlans[0].id } } },
  })).id;
  [seller, other] = await Promise.all(accounts.map(loginAs));
});

beforeEach(async () => {
  await clear();
  vi.clearAllMocks();
  uploadFileService.mockImplementation(async ({ publicId }) => ({ publicId, resourceType: "raw" }));
});

afterAll(async () => {
  await clear();
  await prisma.serviceOrder.deleteMany({ where: { id: ids.order } });
  await prisma.pricingPlan.deleteMany({ where: { serviceId: ids.service } });
  await prisma.service.deleteMany({ where: { id: ids.service } });
  await prisma.serviceGroup.deleteMany({ where: { id: ids.group } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.sellerOnboarding.deleteMany({ where: { sellerProfileId: { in: ids.profiles } } });
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("Google Drive links", () => {
  const valid = (url) => productLinkSchema.safeParse({ url }).success;

  it.each([
    DRIVE,
    `${DRIVE}?usp=sharing`,
    "https://drive.google.com/drive/u/0/folders/1AbCdEfGhIjKlMn",
    "https://drive.google.com/file/d/1AbCdEfGhIjKlMn/view",
    "https://drive.google.com/open?id=1AbCdEfGhIjKlMn",
    "https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMn/edit",
  ])("accepts %s", (url) => expect(valid(url)).toBe(true));

  it.each([
    "",
    "my images",
    "drive.google.com/drive/folders/1AbCdEfGhIjKlMn",
    "http://drive.google.com/drive/folders/1AbCdEfGhIjKlMn",
    "https://drive.google.com",
    "https://drive.google.com/drive/my-drive",
    "https://drive.google.com.evil.test/drive/folders/1AbCdEfGhIjKlMn",
    "https://evil.test/drive.google.com/folders/1AbCdEfGhIjKlMn",
    "https://drive.google.com@evil.test/drive/folders/1AbCdEfGhIjKlMn",
    "https://user:pass@drive.google.com/drive/folders/1AbCdEfGhIjKlMn",
    "javascript:alert(1)//drive.google.com/folders/1AbCdEfGhIjKlMn",
  ])("refuses %s", (url) => expect(valid(url)).toBe(false));
});

describe("product files", () => {
  it.each([
    ["plain", CSV],
    ["quoted commas and line breaks", 'name,details\n"Shirt, blue","Soft\ncotton"\n'],
    ["Windows line ends, a BOM and blank rows", "\uFEFFname,price\r\nShirt,499\r\n,\r\n"],
  ])("accepts a valid CSV: %s", async (_name, content) => {
    expect((await upload(seller, content)).status).toBe(201);
  });

  it.each([
    ["empty", " \n", /empty/],
    ["only column names", "name,price\n", /no products/],
    ["not separated by commas", "hello world\nanother line\n", /commas/],
    ["uneven rows", "name,price\nShirt\n", /columns/],
    ["a renamed binary file", Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 0]), /not a valid CSV/],
  ])("refuses a CSV that is %s", async (_name, content, message) => {
    const res = await upload(seller, content);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(message);
    expect(uploadFileService).not.toHaveBeenCalled();
  });

  it("accepts a real Excel file and refuses a fake one, or another file type", async () => {
    const type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    const book = new ExcelJS.Workbook();
    book.addWorksheet("Products").addRows([["name", "price"], ["Shirt", 499]]);
    expect((await upload(seller, await book.xlsx.writeBuffer(), "Products.xlsx", type)).status).toBe(201);
    expect((await upload(seller, CSV, "fake.xlsx", type)).status).toBe(400);
    expect((await upload(seller, "%PDF-1.4", "products.pdf", "application/pdf")).status).toBe(400);
    expect((await seller.post(`${URL}/file`)).status).toBe(400);
  });
});

describe("a seller's submissions", () => {
  it("keeps every file and link, newest first, without the stored reference", async () => {
    await upload(seller, CSV, "Summer 2027.csv");
    const res = await seller.post(`${URL}/link`).send({ url: DRIVE, note: " " });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      canSubmit: true,
      items: [{ type: "DRIVE_LINK", url: DRIVE, note: null }, { type: "FILE", fileName: "Summer 2027.csv", bytes: CSV.length, note: "Summer range" }],
    });
    const { publicId } = await prisma.productSubmission.findFirst({ where: { sellerProfileId: ids.profiles[0], type: "FILE" } });
    expect(publicId).toMatch(/^Summer-2027-[a-f0-9]{16}\.csv$/);
    expect(JSON.stringify(res.body)).not.toContain(publicId);
    expect((await seller.get(`${URL}/${res.body.data.items[1].id}/link`)).body.data.url).toBe(`https://files.test/${publicId}`);
  });

  it("hides a removed one but keeps the record", async () => {
    const [{ id }] = (await upload(seller, CSV)).body.data.items;
    expect((await seller.delete(`${URL}/${id}`)).body.data.items).toEqual([]);
    expect((await seller.get(`${URL}/${id}/link`)).status).toBe(404);
    expect((await seller.delete(`${URL}/${id}`)).status).toBe(404);
    expect((await prisma.productSubmission.findUnique({ where: { id } })).removedAt).toBeTruthy();
  });

  it("is closed to other sellers and to sellers without the listing service", async () => {
    const [{ id }] = (await upload(seller, CSV)).body.data.items;
    expect((await other.get(URL)).body.data).toEqual({ canSubmit: false, items: [] });
    expect((await other.get(`${URL}/${id}/link`)).status).toBe(404);
    expect((await other.delete(`${URL}/${id}`)).status).toBe(404);
    expect((await other.post(`${URL}/link`).send({ url: DRIVE })).status).toBe(409);
    expect((await upload(other, CSV)).status).toBe(409);
  });
});
