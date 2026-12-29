import { prisma } from "../../../../config/db.js";
import { httpError } from "../catalogue.shared.js";
import { assertReady, CATALOGUE, lockService } from "../services/services.readiness.js";
import { checkPlan } from "../services/services.rules.js";

const { include } = CATALOGUE.pricingPlans;

export const presentPlan = ({ _count, commissionSlabs, ...plan }) => ({
  ...plan,
  // Used in an order: the pricing type and billing cycle can no longer change
  inUse: _count.orderItems > 0,
  commissionSlabs: commissionSlabs.map((slab) => ({
    ...slab,
    minMonthlyGmv: Number(slab.minMonthlyGmv), // BigInt cannot be sent as JSON
  })),
});

const findPlan = async (id, client = prisma) => {
  const plan = await client.pricingPlan.findUnique({ where: { id }, include });
  if (!plan) throw httpError(404, "Pricing plan not found.");
  return plan;
};

const assertSegments = async (tx, rates) => {
  const ids = rates.map((rate) => rate.segmentId).filter(Boolean);
  const found = await tx.marketplaceSegment.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw httpError(400, "One of the segments does not exist.");
};

const assertServiceReady = async (tx, serviceId) => {
  const service = await tx.service.findUnique({ where: { id: serviceId }, include: CATALOGUE });
  if (service.status === "ACTIVE") assertReady(service);
};

const priceRows = ({ rates, commissionSlabs }) => ({
  rates: { create: rates },
  commissionSlabs: {
    create: commissionSlabs.map((slab) => ({ ...slab, minMonthlyGmv: BigInt(slab.minMonthlyGmv) })),
  },
});

export const createPlan = (serviceId, input) => {
  const { rates, commissionSlabs, ...plan } = checkPlan(input);
  return prisma.$transaction(async (tx) => {
    const [service] = await lockService(tx, serviceId);
    if (!service) throw httpError(404, "Service not found.");
    await assertSegments(tx, rates);
    const created = await tx.pricingPlan.create({
      data: { ...plan, serviceId, ...priceRows({ rates, commissionSlabs }) },
      include,
    });
    await assertServiceReady(tx, serviceId);
    return presentPlan(created);
  });
};

// Locks the plan's service first, so the plan is read after any other edit has finished
const changePlan = async (id, change) => {
  const { serviceId } = await findPlan(id);
  return prisma.$transaction(async (tx) => {
    await lockService(tx, serviceId);
    const updated = await change(tx, await findPlan(id, tx));
    await assertServiceReady(tx, serviceId);
    return presentPlan(updated);
  });
};

// Orders keep their own copy of names, prices and slabs, so replacing these rows
// changes only new selections.
export const updatePlan = (id, input) => {
  const { rates, commissionSlabs, ...plan } = checkPlan(input);
  return changePlan(id, async (tx, current) => {
    const typeChanged = plan.basis !== current.basis || plan.billingCycle !== current.billingCycle;
    if (typeChanged && current._count.orderItems > 0) {
      throw httpError(
        409,
        "This plan is already used in an order, so its pricing type and billing cycle cannot change. Create a new plan instead.",
      );
    }
    await assertSegments(tx, rates);
    await tx.pricingRate.deleteMany({ where: { planId: id } });
    await tx.commissionSlab.deleteMany({ where: { planId: id } });
    return tx.pricingPlan.update({
      where: { id },
      data: { ...plan, ...priceRows({ rates, commissionSlabs }) },
      include,
    });
  });
};

export const updatePlanStatus = (id, status) =>
  changePlan(id, (tx) => tx.pricingPlan.update({ where: { id }, data: { status }, include }));
