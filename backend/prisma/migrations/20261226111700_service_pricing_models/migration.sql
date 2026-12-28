ALTER TYPE "PricingModel" ADD VALUE 'MARKETPLACE';
ALTER TYPE "PricingModel" ADD VALUE 'PER_PRODUCT';
ALTER TYPE "PricingModel" ADD VALUE 'SALES_BAND';

ALTER TABLE "SellerProfile"
ADD COLUMN "combinedMonthlySales" BIGINT;

ALTER TABLE "Service"
ADD COLUMN "unitPrice" INTEGER,
ADD COLUMN "imagePricePerImage" INTEGER,
ADD COLUMN "imagesPerProduct" INTEGER;

ALTER TABLE "ServiceMarketplace"
ADD COLUMN "price" INTEGER;

CREATE TABLE "ServiceSalesBand" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "minSales" BIGINT NOT NULL,
    "maxSales" BIGINT,
    "commissionBps" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceSalesBand_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ServiceSalesBand_serviceId_idx" ON "ServiceSalesBand"("serviceId");

ALTER TABLE "ServiceSalesBand"
ADD CONSTRAINT "ServiceSalesBand_serviceId_fkey"
FOREIGN KEY ("serviceId") REFERENCES "Service"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SellerService"
ALTER COLUMN "cost" TYPE INTEGER USING ROUND("cost" * 100)::INTEGER,
ALTER COLUMN "cost" DROP NOT NULL,
ALTER COLUMN "duration" DROP NOT NULL,
ALTER COLUMN "noOfDays" DROP NOT NULL,
ADD COLUMN "selection" JSONB,
ADD COLUMN "quotePending" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Agreement"
ALTER COLUMN "totalAmount" TYPE INTEGER USING ROUND("totalAmount" * 100)::INTEGER;
