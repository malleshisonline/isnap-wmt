import { Router } from "express";
import { prisma } from "../../../config/db.js";
import { startingPrice } from "../../admin/master-data/services/services.pricing.js";

const router = Router();
const active = { status: "ACTIVE" };
const bySort = [{ sortOrder: "asc" }, { name: "asc" }];

router.get("/catalog", async (req, res, next) => {
  try {
    const groups = await prisma.serviceGroup.findMany({
      where: { ...active, services: { some: active } },
      orderBy: bySort,
      select: { id: true, name: true, description: true, services: {
        where: active,
        orderBy: bySort,
        select: {
          id: true, name: true, description: true,
          pricingModel: true, fromPrice: true, needsMarketplaces: true,
          priceTiers: { orderBy: { sortOrder: "asc" } },
          durations: { orderBy: { months: "asc" } },
          marketplaces: {
            where: { marketplace: active },
            select: { marketplace: { select: { id: true, name: true, type: true, logoUrl: true } } },
          },
        },
      } },
    });

    res.json({ groups: groups.map((g) => ({
      ...g,
      services: g.services.map((s) => ({
        ...s,
        startingPrice: startingPrice(s),
        marketplaces: s.marketplaces.map((m) => m.marketplace),
      })),
    })) });
  } catch (error) {
    next(error);
  }
});

export default router;