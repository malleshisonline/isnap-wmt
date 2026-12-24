/*
  Warnings:

  - You are about to drop the column `defaultCost` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `defaultDays` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `defaultDuration` on the `Service` table. All the data in the column will be lost.
  - Added the required column `groupId` to the `Service` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "MarketplaceType" AS ENUM ('ECOMMERCE', 'QUICK_COMMERCE');

-- CreateEnum
CREATE TYPE "PricingModel" AS ENUM ('FIXED', 'TIERED', 'QUOTE');

-- AlterTable
ALTER TABLE "Service" DROP COLUMN "defaultCost",
DROP COLUMN "defaultDays",
DROP COLUMN "defaultDuration",
ADD COLUMN     "fromPrice" DECIMAL(12,2),
ADD COLUMN     "groupId" TEXT,
ADD COLUMN     "needsMarketplaces" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "pricingModel" "PricingModel" NOT NULL DEFAULT 'FIXED',
ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ServiceGroup" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Marketplace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "MarketplaceType" NOT NULL,
    "logoUrl" TEXT,
    "logoPublicId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Marketplace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceMarketplace" (
    "serviceId" TEXT NOT NULL,
    "marketplaceId" TEXT NOT NULL,

    CONSTRAINT "ServiceMarketplace_pkey" PRIMARY KEY ("serviceId","marketplaceId")
);

-- CreateTable
CREATE TABLE "ServicePriceTier" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "minProducts" INTEGER,
    "maxProducts" INTEGER,
    "basePrice" DECIMAL(12,2),
    "extraMarketplacePrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "isCustomQuote" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ServicePriceTier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceDuration" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "months" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "priceFactor" DECIMAL(6,3) NOT NULL DEFAULT 1,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ServiceDuration_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceGroup_name_key" ON "ServiceGroup"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Marketplace_name_key" ON "Marketplace"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Marketplace_code_key" ON "Marketplace"("code");

-- CreateIndex
CREATE INDEX "ServicePriceTier_serviceId_idx" ON "ServicePriceTier"("serviceId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceDuration_serviceId_months_key" ON "ServiceDuration"("serviceId", "months");

-- CreateIndex
CREATE INDEX "Service_groupId_idx" ON "Service"("groupId");

-- AddForeignKey
ALTER TABLE "Service" ADD CONSTRAINT "Service_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "ServiceGroup"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceMarketplace" ADD CONSTRAINT "ServiceMarketplace_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceMarketplace" ADD CONSTRAINT "ServiceMarketplace_marketplaceId_fkey" FOREIGN KEY ("marketplaceId") REFERENCES "Marketplace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServicePriceTier" ADD CONSTRAINT "ServicePriceTier_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDuration" ADD CONSTRAINT "ServiceDuration_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;
