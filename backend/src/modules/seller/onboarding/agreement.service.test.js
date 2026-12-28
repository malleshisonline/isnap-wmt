import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderAgreement } from "./agreement.service.js";

const template = readFileSync(new URL("../../../../templates/agreement.html", import.meta.url), "utf8");

describe("renderAgreement", () => {
  it("renders seller services and keeps recurring KAM charges outside the agreement total", () => {
    const profile = {
      businessName: "Example Business",
      gstNumber: null,
      address: "1 Test Road",
      city: "Hyderabad",
      state: "Telangana",
      pincode: "500001",
      spocName: "Example Contact",
      services: [
        {
          serviceName: "Catalogue Listing",
          cost: 25000,
          taxRate: 18,
          selection: { marketplaceNames: ["Amazon"], productCount: 1 },
          service: { pricingModel: "PER_PRODUCT", salesBands: [] },
        },
        {
          serviceName: "Key Account Management",
          cost: 8000000,
          taxRate: 0,
          selection: {},
          service: {
            pricingModel: "SALES_BAND",
            salesBands: [{ label: "Up to INR 10 lakh", commissionBps: 800 }],
          },
        },
      ],
    };

    const { content, totalAmount } = renderAgreement(
      template,
      profile,
      new Date("2026-12-26T05:00:00.000Z"),
    );

    expect(content).toContain("Example Business");
    expect(content).toContain("Contact person: Example Contact");
    expect(content).toContain("26 December 2026");
    expect(content).toContain("<td>Catalogue Listing</td>");
    expect(content).toContain("<td>Amazon</td>");
    expect(content).toContain("<td>1</td>");
    expect(content).not.toContain("Example Business (GSTN:");
    expect(content).not.toContain("<td>Key Account Management</td>");
    expect(content).toContain("Up to INR 10 lakh");
    expect(content).toContain("<td>8%</td>");
    expect(content).toContain("<td>₹250.00</td>");
    expect(content).toContain("<td>₹45.00</td>");
    expect(content).toContain("<td>₹295.00</td>");
    expect(totalAmount).toBe(29500);
  });
});
