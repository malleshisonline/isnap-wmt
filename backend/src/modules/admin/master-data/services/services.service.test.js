import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma } = vi.hoisted(() => ({
  prisma: {
    service: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("../../../../config/db.js", () => ({ prisma }));

import { updateService } from "./services.service.js";

describe("updateService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the updated service in its presented form", async () => {
    const service = {
      id: "service-1",
      name: "Updated service",
      fromPrice: null,
      unitPrice: null,
      imagePricePerImage: null,
      marketplaces: [],
      priceTiers: [],
      durations: [],
      salesBands: [],
    };
    prisma.service.findUnique.mockResolvedValue(service);
    prisma.service.update.mockResolvedValue(service);

    await expect(updateService("service-1", { name: "Updated service" }))
      .resolves.toMatchObject({ id: "service-1", name: "Updated service" });
  });
});
