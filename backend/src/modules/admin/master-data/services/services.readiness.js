// Database side of the "ready to sell" rule. The rule itself is in services.rules.js.
import { httpError } from "../catalogue.shared.js";
import { missingForSale } from "./services.rules.js";

const NOT_READY = "SERVICE_NOT_READY";

// The parts of a service that decide whether it can be sold
export const CATALOGUE = {
  marketplaces: {
    orderBy: [
      { marketplace: { segment: { sortOrder: "asc" } } },
      { marketplace: { sortOrder: "asc" } },
      { marketplace: { name: "asc" } },
    ],
    select: {
      marketplace: {
        select: {
          id: true, name: true, code: true, logoUrl: true, status: true,
          segment: { select: { id: true, name: true, status: true } },
        },
      },
    },
  },
  pricingPlans: {
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      rates: { orderBy: { segment: { sortOrder: "asc" } } },
      commissionSlabs: { orderBy: { minMonthlyGmv: "asc" } },
      _count: { select: { orderItems: true } },
    },
  },
};

// Edits to the same service wait for each other, so two valid edits cannot combine into an
// unsellable live service.
export const lockService = (tx, id) =>
  tx.$queryRaw`SELECT "id" FROM "Service" WHERE "id" = ${id} FOR UPDATE`;

export const assertReady = (service) => {
  const missing = missingForSale(service);
  if (missing.length) {
    throw httpError(409, `${service.name} is not ready to sell. ${missing.join(" ")}`, {
      code: NOT_READY,
      missing,
    });
  }
};

// Call inside the transaction, after a change: throwing rolls the change back
export const assertLiveServicesReady = async (tx, where) => {
  const services = await tx.service.findMany({
    where: { ...where, status: "ACTIVE" },
    include: CATALOGUE,
  });
  const broken = services
    .map((service) => ({ name: service.name, missing: missingForSale(service) }))
    .filter(({ missing }) => missing.length);
  if (broken.length) {
    throw httpError(
      409,
      `This would leave live services that cannot be sold. Fix or deactivate them first. ${broken
        .map(({ name, missing }) => `${name}: ${missing.join(" ")}`)
        .join(" ")}`,
      { code: NOT_READY, services: broken },
    );
  }
};
