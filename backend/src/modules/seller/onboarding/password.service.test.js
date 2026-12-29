import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { api } from "../../../test/helpers.js";

const URL = `${api}/seller-portal/onboarding`;
const PASSWORD = "correct horse battery";
const tag = crypto.randomBytes(4).toString("hex");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const users = [];
const onboardings = [];
let count = 0;
let agent, email, user, onboarding;

const newToken = async () => {
  const token = crypto.randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: { userId: user.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 60_000) },
  });
  return token;
};
const set = (password = PASSWORD, who = agent) => who.post(`${URL}/password`).send({ password });
const login = (password = PASSWORD) => request.agent(app).post(`${api}/auth/login`).send({ email, password });
const saved = () => prisma.user.findUnique({
  where: { id: user.id }, include: { sellerProfile: { include: { onboarding: { include: { events: true } } } } },
});

// A fresh seller for every test, waiting at the password step
beforeEach(async () => {
  email = `pw${(count += 1)}.${tag}@test.local`;
  user = await prisma.user.create({
    data: {
      name: `Pw ${tag}`, email, role: "SELLER",
      sellerProfile: { create: { sellerName: "Pw", mobileNumber: "9876543210", contactEmail: `contact.${email}` } },
    },
    include: { sellerProfile: true },
  });
  users.push(user.id);
  onboarding = await prisma.sellerOnboarding.create({
    data: { sellerProfileId: user.sellerProfile.id, createdById: user.id, status: "PASSWORD_PENDING" },
  });
  onboardings.push(onboarding.id);
  agent = request.agent(app);
  expect((await agent.post(`${URL}/session`).send({ token: await newToken() })).status).toBe(200);
});

afterAll(async () => {
  for (const id of onboardings) await prisma.userSession.deleteMany({ where: { sess: { path: ["onboardingId"], equals: id } } });
  for (const id of users) await prisma.userSession.deleteMany({ where: { sess: { path: ["userId"], equals: id } } });
  await prisma.onboardingEvent.deleteMany({ where: { onboardingId: { in: onboardings } } });
  await prisma.sellerOnboarding.deleteMany({ where: { id: { in: onboardings } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe("POST /onboarding/password", () => {
  it("activates the account, ends onboarding and lets the seller log in", async () => {
    const unusedLink = await newToken();
    expect((await agent.get(`${URL}/me`)).body.data).toMatchObject({ status: "PASSWORD_PENDING", loginEmail: email });
    expect((await login()).status).toBe(401);

    const res = await set();
    expect(res.status).toBe(200);
    expect(res.headers["set-cookie"][0]).toMatch(/^isnap\.sid=;/);

    const row = await saved();
    expect(row).toMatchObject({ accountStatus: "ACTIVE", sellerProfile: { onboarding: { status: "COMPLETED" } } });
    expect(row.sellerProfile.onboarding.completedAt).not.toBeNull();
    expect(row.sellerProfile.onboarding.events).toMatchObject([{ fromStatus: "PASSWORD_PENDING", toStatus: "COMPLETED" }]);
    expect(row.passwordHash).not.toContain(PASSWORD);

    expect((await agent.get(`${URL}/me`)).status).toBe(401);
    expect((await request(app).post(`${URL}/session`).send({ token: unusedLink })).status).toBe(400);
    const loggedIn = await login();
    expect(loggedIn.status).toBe(200);
    expect(loggedIn.body.user.role).toBe("SELLER");
  });

  it("rejects bad passwords and missing sessions", async () => {
    for (const password of ["short", "x".repeat(129), 123456789012, undefined]) {
      expect((await set(password ?? null)).status).toBe(400);
    }
    expect((await set(PASSWORD, request(app))).status).toBe(401);
    expect((await saved()).accountStatus).toBe("INVITED");
  });

  it("cannot be used to skip the payment", async () => {
    await prisma.sellerOnboarding.update({ where: { id: onboarding.id }, data: { status: "PAYMENT_PENDING" } });
    expect((await set()).status).toBe(409);
    expect(await saved()).toMatchObject({ accountStatus: "INVITED", passwordHash: null });
  });

  it("cannot re-activate a suspended account, and changes nothing", async () => {
    await prisma.user.update({ where: { id: user.id }, data: { accountStatus: "SUSPENDED" } });
    expect((await set()).status).toBe(409);
    expect(await saved()).toMatchObject({
      accountStatus: "SUSPENDED", passwordHash: null, sellerProfile: { onboarding: { status: "PASSWORD_PENDING" } },
    });
  });

  it("accepts only one of two simultaneous requests", async () => {
    const results = await Promise.all([set("first password 1"), set("second password 2")]);
    expect(results.filter((res) => res.status === 200)).toHaveLength(1);
    expect((await saved()).sellerProfile.onboarding.events).toHaveLength(1);
  });
});
