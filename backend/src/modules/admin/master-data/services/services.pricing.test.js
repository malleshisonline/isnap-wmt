import { describe, expect, it } from "vitest";
import { calculatePrice } from "./services.pricing.js";

describe("calculatePrice", () => {
  it("adds the configured price for each selected marketplace", () => {
    const service = {
      pricingModel: "MARKETPLACE",
      needsMarketplaces: true,
      marketplaces: [
        { marketplaceId: "amazon", price: 500000 },
        { marketplaceId: "quick-commerce", price: 1100000 },
      ],
      priceTiers: [],
      durations: [],
    };

    expect(calculatePrice(service, {
      marketplaceIds: ["amazon", "quick-commerce"],
    })).toEqual({ price: 1600000, needsQuote: false });
  });

  it("prices product listings per SKU and marketplace, with image creation per SKU", () => {
    const service = {
      pricingModel: "PER_PRODUCT",
      needsMarketplaces: true,
      unitPrice: 25000,
      imagePricePerImage: 5000,
      imagesPerProduct: 4,
      marketplaces: [{ marketplaceId: "amazon" }],
      priceTiers: [],
      durations: [],
    };

    expect(calculatePrice(service, {
      marketplaceIds: ["amazon"],
      productCount: 1,
      imageCreation: true,
    })).toEqual({ price: 45000, needsQuote: false });
  });

  it("applies the selected KAM band percentage to the full monthly sales", () => {
    const service = {
      pricingModel: "SALES_BAND",
      salesBands: [
        { minSales: 0n, maxSales: 100000000n, commissionBps: 800 },
        { minSales: 100000001n, maxSales: 500000000n, commissionBps: 600 },
        { minSales: 500000001n, maxSales: 3000000000n, commissionBps: 400 },
        { minSales: 3000000001n, maxSales: null, commissionBps: 200 },
      ],
    };

    expect(calculatePrice(service, { salesAmount: 100000001n })).toEqual({
      price: 6000000,
      needsQuote: false,
    });
    expect(calculatePrice(service, { salesAmount: 35000000000n })).toEqual({
      price: 700000000,
      needsQuote: false,
    });
    expect(calculatePrice(service, { salesAmount: undefined })).toEqual({
      price: null,
      needsQuote: true,
    });
  });

  it("keeps custom quotes out of the calculated total", () => {
    expect(calculatePrice({ pricingModel: "QUOTE" }, {})).toEqual({
      price: null,
      needsQuote: true,
    });
  });
});
