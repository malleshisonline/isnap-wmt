import { Router } from "express";
import { prisma } from "../../../config/db.js";
import { calculatePrice } from "../../admin/master-data/services/services.pricing.js";
import { presentService } from "../../admin/master-data/services/services.service.js";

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
          unitPrice: true, imagePricePerImage: true, imagesPerProduct: true,
          priceTiers: { orderBy: { sortOrder: "asc" } },
          durations: { orderBy: { months: "asc" } },
          salesBands: { orderBy: { sortOrder: "asc" } },
          marketplaces: {
            where: { marketplace: active },
            select: {
              price: true,
              marketplace: { select: { id: true, name: true, type: true, logoUrl: true } },
            },
          },
        },
      } },
    });

    res.json({ groups: groups.map((g) => ({
      ...g,
      services: g.services.map((service) => {
        const presented = presentService(service);
        delete presented.salesBands;
        const bandPrice = service.pricingModel === "SALES_BAND"
          ? calculatePrice(service, {
              salesAmount: req.onboarding.sellerProfile?.combinedMonthlySales ?? undefined,
            })
          : null;
        return {
          ...presented,
          estimatedPrice: bandPrice?.price == null ? null : bandPrice.price / 100,
          needsQuote: service.pricingModel === "QUOTE" || Boolean(bandPrice?.needsQuote),
        };
      }),
    })) });
  } catch (error) {
    next(error);
  }
});

export default router;