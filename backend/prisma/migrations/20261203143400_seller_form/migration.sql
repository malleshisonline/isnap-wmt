-- Preserve the existing implicit seller-to-service assignments while moving
-- their data into the form-backed SellerService model.
ALTER TABLE "_SellerToService" DROP CONSTRAINT "_SellerToService_A_fkey";
ALTER TABLE "_SellerToService" DROP CONSTRAINT "_SellerToService_B_fkey";

ALTER TABLE "Lead" ALTER COLUMN "email" SET NOT NULL;

ALTER TABLE "Seller" ADD COLUMN "sellerName" TEXT;
UPDATE "Seller" SET "sellerName" = "businessName";
ALTER TABLE "Seller" ALTER COLUMN "sellerName" SET NOT NULL;
ALTER TABLE "Seller" ALTER COLUMN "address" DROP NOT NULL;

CREATE TABLE "SellerService" (
    "id" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "cost" DECIMAL(10,2) NOT NULL,
    "duration" TEXT,
    "numberOfDays" INTEGER NOT NULL,
    "teamName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerService_pkey" PRIMARY KEY ("id")
);

INSERT INTO "SellerService" ("id", "sellerId", "serviceId", "cost", "numberOfDays")
SELECT
    'legacy_' || ROW_NUMBER() OVER (ORDER BY assignment."A", assignment."B")::TEXT,
    assignment."A",
    assignment."B",
    service."cost",
    service."durationDays"
FROM "_SellerToService" AS assignment
JOIN "Service" AS service ON service."id" = assignment."B";

DROP TABLE "_SellerToService";

CREATE INDEX "SellerService_serviceId_idx" ON "SellerService"("serviceId");
CREATE UNIQUE INDEX "SellerService_sellerId_serviceId_key"
    ON "SellerService"("sellerId", "serviceId");
CREATE UNIQUE INDEX "Lead_email_key" ON "Lead"("email");

ALTER TABLE "SellerService"
    ADD CONSTRAINT "SellerService_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "Seller"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SellerService"
    ADD CONSTRAINT "SellerService_serviceId_fkey"
    FOREIGN KEY ("serviceId") REFERENCES "Service"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
