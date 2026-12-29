import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../../../config/db.js";
import { getSellerById, updateSeller } from "./seller.service.js";
import { createSellerSchema, updateSellerSchema } from "./seller.validation.js";

const tag = crypto.randomBytes(4).toString("hex");
const admin = { user: { id: "admin", role: "ADMIN" }, scope: "ALL" };
const ids = {};

beforeAll(async () => {
  ids.group = (await prisma.serviceGroup.create({ data: { name: `Group ${tag}` } })).id;
  ids.department = (await prisma.department.create({ data: { name: `Dept ${tag}` } })).id;
  const service = await prisma.service.create({
    data: {
      name: `Service ${tag}`, serviceCode: `S_${tag}`, groupId: ids.group, departmentId: ids.department, gstRateBps: 1800,
      pricingPlans: { create: { code: "STANDARD", name: "Standard", basis: "FLAT", billingCycle: "ONE_TIME" } },
    },
    include: { pricingPlans: true },
  });
  const user = await prisma.user.create({
    data: {
      name: "Before", email: `seller.${tag}@test.local`, role: "SELLER",
      sellerProfile: { create: { sellerName: "Before", mobileNumber: "9876543210", contactEmail: `seller.${tag}@test.local` } },
    },
    include: { sellerProfile: true },
  });
  ids.user = user.id;
  ids.profile = user.sellerProfile.id;
  ids.item = {
    serviceId: service.id, planId: service.pricingPlans[0].id, serviceName: service.name, planName: "Standard",
    charges: { create: {
      type: "ONE_TIME", description: "Test", unitAmount: 500000, quantity: 1, amount: 500000n, gstRateBps: 1800, gstAmount: 90000n,
    } },
  };
});

afterAll(async () => {
  await prisma.serviceOrder.deleteMany({ where: { sellerProfileId: ids.profile } });
  await prisma.user.deleteMany({ where: { id: ids.user } });
  await prisma.pricingPlan.deleteMany({ where: { service: { groupId: ids.group } } });
  await prisma.service.deleteMany({ where: { groupId: ids.group } });
  await prisma.serviceGroup.deleteMany({ where: { id: ids.group } });
  await prisma.department.deleteMany({ where: { id: ids.department } });
  await prisma.$disconnect();
});

describe("admin seller details", () => {
  it("shows no order until the seller has confirmed one", async () => {
    await prisma.serviceOrder.create({ data: { sellerProfileId: ids.profile, status: "CANCELLED" } });
    expect((await getSellerById(ids.user, admin)).sellerProfile.serviceOrder).toBeNull();
  });

  it("shows the saved order, and editing the seller leaves it unchanged", async () => {
    await prisma.serviceOrder.create({
      data: { sellerProfileId: ids.profile, status: "CONFIRMED", items: { create: ids.item } },
    });
    const updated = await updateSeller(ids.user, { sellerName: "After", combinedMonthlySales: 1500.5 }, undefined, admin);

    expect(updated.name).toBe("After");
    expect(updated.sellerProfile).toMatchObject({
      sellerName: "After",
      combinedMonthlySales: 150050,
      serviceOrder: {
        status: "CONFIRMED",
        items: [{ planName: "Standard", charges: [{ type: "ONE_TIME", amount: 500000, gstAmount: 90000 }] }],
        summary: { payableNow: 590000 },
      },
    });
    expect(() => JSON.stringify(updated)).not.toThrow(); // no BigInt left
  });

  it("does not accept services from an admin", () => {
    for (const schema of [createSellerSchema, updateSellerSchema]) {
      const { error } = schema.safeParse({ services: "[]" });
      expect(error.issues.some((issue) => issue.code === "unrecognized_keys")).toBe(true);
    }
  });
});
