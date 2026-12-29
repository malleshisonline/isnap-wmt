// Loads a saved service order and prepares it for the API
import { summarise } from "./service-order.pricing.js";

// Prisma include: the frozen order with everything the agreement and the admin screen need
export const ORDER_DETAILS = {
  items: {
    orderBy: [{ service: { sortOrder: "asc" } }, { serviceName: "asc" }],
    include: {
      charges: {
        orderBy: { sortOrder: "asc" },
        include: { orderItemMarketplace: { select: { marketplace: { select: { name: true } } } } },
      },
      commissionSlabs: { orderBy: { minMonthlyGmv: "asc" } },
      marketplaces: {
        orderBy: { marketplace: { sortOrder: "asc" } },
        select: { skuCount: true, marketplace: { select: { name: true } } },
      },
    },
  },
};

// Money is in paise. BigInt cannot be sent as JSON, so it becomes a number here.
export const presentOrder = (order) => ({
  id: order.id,
  status: order.status,
  confirmedAt: order.confirmedAt,
  items: order.items.map((item) => ({
    id: item.id,
    serviceId: item.serviceId,
    serviceName: item.serviceName,
    planName: item.planName,
    termMonths: item.termMonths,
    marketplaces: item.marketplaces.map(({ skuCount, marketplace }) => ({ name: marketplace.name, skuCount })),
    charges: item.charges.map((line) => ({
      id: line.id,
      type: line.type,
      marketplace: line.orderItemMarketplace?.marketplace.name ?? null,
      unitAmount: line.unitAmount,
      quantity: line.quantity,
      amount: Number(line.amount),
      gstAmount: Number(line.gstAmount),
    })),
    commissionSlabs: item.commissionSlabs.map((slab) => ({
      minMonthlyGmv: Number(slab.minMonthlyGmv),
      commissionBps: slab.commissionBps,
    })),
  })),
  summary: summarise(order.items),
});
