import crypto from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../../app.js";
import { prisma } from "../../../config/db.js";
import { api } from "../../../test/helpers.js";

const URL = `${api}/seller-portal/onboarding`;
const tag = crypto.randomBytes(4).toString("hex");
const active = `Active ${tag}`;
const inactive = `Inactive ${tag}`;
const agent = request.agent(app);
let user, onboarding;

beforeAll(async () => {
  await prisma.state.createMany({ data: [{ name: active }, { name: inactive, status: "INACTIVE" }] });
  const email = `states.${tag}@test.local`;
  user = await prisma.user.create({
    data: {
      name: `States ${tag}`, email, role: "SELLER",
      sellerProfile: { create: { sellerName: "States", mobileNumber: "9876543210", contactEmail: email } },
    },
    include: { sellerProfile: true },
  });
  onboarding = await prisma.sellerOnboarding.create({
    data: { sellerProfileId: user.sellerProfile.id, createdById: user.id, status: "BUSINESS_INFO" },
  });
  const token = crypto.randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: {
      userId: user.id,
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  expect((await agent.post(`${URL}/session`).send({ token })).status).toBe(200);
});

afterAll(async () => {
  if (onboarding) {
    await prisma.userSession.deleteMany({ where: { sess: { path: ["onboardingId"], equals: onboarding.id } } });
    await prisma.onboardingEvent.deleteMany({ where: { onboardingId: onboarding.id } });
    await prisma.sellerOnboarding.delete({ where: { id: onboarding.id } });
  }
  if (user) await prisma.user.delete({ where: { id: user.id } });
  await prisma.state.deleteMany({ where: { name: { in: [active, inactive] } } });
  await prisma.$disconnect();
});

describe("onboarding states", () => {
  it("lists only the active states from master data", async () => {
    const res = await agent.get(`${URL}/states`);
    expect(res.status).toBe(200);
    const names = res.body.data.states.map((state) => state.name);
    expect(names).toContain(active);
    expect(names).not.toContain(inactive);
  });

  it("saves a listed state and rejects any other", async () => {
    expect((await agent.put(`${URL}/business`).send({ state: active })).status).toBe(200);
    expect((await agent.put(`${URL}/business`).send({ state: inactive })).status).toBe(400);
    expect((await agent.put(`${URL}/business`).send({ state: `Unknown ${tag}` })).status).toBe(400);
  });
});
