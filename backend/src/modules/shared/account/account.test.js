// Everyone's own profile, photo and password
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { api, loginAs, makeUser, TEST_PASSWORD } from "../../../test/helpers.js";
import { deleteFileService, uploadFileService } from "../../admin/uploads/uploads.service.js";

vi.mock("../../admin/uploads/uploads.service.js", async (original) => ({
  ...(await original()), uploadFileService: vi.fn(), deleteFileService: vi.fn(async () => ({})),
}));

const URL = `${api}/account`;
const tag = `ac${Date.now()}`;
const users = [];
const u = {};
const agents = {};
let department;

const photo = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const audits = (who, action) => prisma.auditLog.findMany({ where: { actorId: u[who].id, action } });

beforeAll(async () => {
  department = await prisma.department.create({ data: { name: `Dept ${tag}` } });
  const staff = { tag, track: users, departmentId: department.id };
  u.admin = await makeUser({ name: "Admin", role: "ADMIN", tag, track: users });
  u.manager = await makeUser({ name: "Manager", role: "MANAGER", ...staff });
  u.employee = await makeUser({ name: "Employee", role: "EMPLOYEE", ...staff });
  u.seller = await makeUser({ name: "Seller", role: "SELLER", tag, track: users });
  await prisma.sellerProfile.create({
    data: { userId: u.seller.id, sellerName: "Seller", mobileNumber: "9876543210", contactEmail: u.seller.email, businessName: "SK Fashions" },
  });
  for (const who of Object.keys(u)) agents[who] = await loginAs(u[who]);
});

beforeEach(() => vi.clearAllMocks());

afterAll(async () => {
  await prisma.auditLog.deleteMany({ where: { actorId: { in: users } } });
  for (const id of users) await prisma.userSession.deleteMany({ where: { sess: { path: ["userId"], equals: id } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.department.deleteMany({ where: { id: department.id } });
  await prisma.$disconnect();
});

const staffInput = { name: "New Name", mobileNumber: "+91 98765-43211", gender: "FEMALE" };
const sellerInput = { name: "New Name", mobileNumber: "9876543211", spocName: "Neha", spocMobileNumber: "9876543212" };

describe("profile", () => {
  it("needs a login on every route", async () => {
    for (const [method, path] of [["get", "profile"], ["patch", "profile"], ["put", "photo"], ["delete", "photo"], ["post", "change-password"]]) {
      expect((await request(app)[method](`${URL}/${path}`)).status).toBe(401);
    }
  });

  it.each([
    ["admin", { name: "New Name" }, { canChangePhoto: false }],
    ["manager", staffInput, { mobileNumber: "9876543211", gender: "FEMALE", canChangePhoto: true }],
    ["employee", staffInput, { mobileNumber: "9876543211", gender: "FEMALE", canChangePhoto: true }],
    ["seller", sellerInput, { ...sellerInput, businessName: "SK Fashions", canChangePhoto: true }],
  ])("lets the %s see and edit their own", async (who, input, expected) => {
    expect((await agents[who].get(`${URL}/profile`)).body.data).toMatchObject({ name: u[who].name, email: u[who].email });
    const res = await agents[who].patch(`${URL}/profile`).send(input);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: "New Name", ...expected });
    expect((await agents[who].get(`${api}/auth/me`)).body.user.name).toBe("New Name");
    // Saving the same values again changes nothing
    await agents[who].patch(`${URL}/profile`).send(input);
    expect(await audits(who, "PROFILE_UPDATED")).toHaveLength(1);
  });

  it("keeps the seller's name the same on the seller profile", async () => {
    expect(await prisma.sellerProfile.findUnique({ where: { userId: u.seller.id } })).toMatchObject({ sellerName: "New Name" });
  });

  it.each([
    ["employee", { ...staffInput, role: "ADMIN" }],
    ["employee", { ...staffInput, departmentId: "x" }],
    ["employee", { ...staffInput, mobileNumber: "123" }],
    ["seller", { ...sellerInput, gstNumber: "36AAACS1234F1Z5" }],
    ["admin", { name: " " }],
  ])("refuses a %s changing %o", async (who, input) => {
    expect((await agents[who].patch(`${URL}/profile`).send(input)).status).toBe(400);
  });
});

describe("photo", () => {
  it.each([["employee", "profile-photo", "profilePhotoUrl"], ["seller", "business-logo", "brandLogoUrl"]])(
    "is replaced and removed by the %s, with the old file deleted", async (who, type, field) => {
      for (const id of ["one", "two"]) {
        uploadFileService.mockResolvedValueOnce({ url: `https://res.cloudinary.com/${id}.png`, publicId: id });
        const res = await agents[who].put(`${URL}/photo`).attach("file", photo, { filename: "a.png", contentType: "image/png" });
        expect(res.body.data.photoUrl).toBe(`https://res.cloudinary.com/${id}.png`);
      }
      expect(uploadFileService).toHaveBeenCalledWith(expect.objectContaining({ type }));
      expect(deleteFileService.mock.calls).toEqual([[{ publicId: "one" }]]);
      expect((await agents[who].get(`${api}/auth/me`)).body.user[field]).toContain("two");
      expect((await agents[who].delete(`${URL}/photo`)).body.data.photoUrl).toBeNull();
      expect(deleteFileService).toHaveBeenLastCalledWith({ publicId: "two" });
    });

  it("must be an image, and is not available to Admin", async () => {
    const send = (who, contentType) => agents[who].put(`${URL}/photo`).attach("file", photo, { filename: "a", contentType });
    expect((await send("employee", "application/pdf")).status).toBe(400);
    expect((await agents.employee.put(`${URL}/photo`)).status).toBe(400);
    expect((await agents.admin.delete(`${URL}/photo`)).status).toBe(409);
    expect(uploadFileService).not.toHaveBeenCalled();
  });
});

describe("password", () => {
  const change = (currentPassword, newPassword) => agents.employee.post(`${URL}/change-password`).send({ currentPassword, newPassword });
  const login = (password) => request(app).post(`${api}/auth/login`).send({ email: u.employee.email, password });

  it("needs the correct current password and a good new one", async () => {
    expect((await change("wrong-password", "Another@123")).status).toBe(400);
    expect((await change(TEST_PASSWORD, "short")).status).toBe(400);
    expect((await change(TEST_PASSWORD, TEST_PASSWORD)).status).toBe(400);
    expect((await login(TEST_PASSWORD)).status).toBe(200);
  });

  it("changes, logs out the other devices and stays logged in here", async () => {
    const otherDevice = await loginAs(u.employee);
    expect((await change(TEST_PASSWORD, "Another@123")).status).toBe(204);
    expect((await otherDevice.get(`${api}/auth/me`)).status).toBe(401);
    expect((await agents.employee.get(`${api}/auth/me`)).status).toBe(200);
    expect((await login(TEST_PASSWORD)).status).toBe(401);
    expect((await login("Another@123")).status).toBe(200);
    const [audit] = await audits("employee", "PASSWORD_CHANGED");
    expect(JSON.stringify(audit)).not.toContain("Another@123");
  });

  it("stops guessing after 10 tries", async () => {
    let status;
    for (let i = 0; i < 11; i += 1) status = (await agents.manager.post(`${URL}/change-password`).send({ currentPassword: "wrong", newPassword: "Another@123" })).status;
    expect(status).toBe(429);
  });
});
