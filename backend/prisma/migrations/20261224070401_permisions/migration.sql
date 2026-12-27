/*
  Warnings:

  - You are about to alter the column `fromPrice` on the `Service` table. The data in that column could be lost. The data in that column will be cast from `Decimal(12,2)` to `Integer`.
  - You are about to alter the column `priceFactor` on the `ServiceDuration` table. The data in that column could be lost. The data in that column will be cast from `Decimal(6,3)` to `Integer`.
  - You are about to alter the column `basePrice` on the `ServicePriceTier` table. The data in that column could be lost. The data in that column will be cast from `Decimal(12,2)` to `Integer`.
  - You are about to alter the column `extraMarketplacePrice` on the `ServicePriceTier` table. The data in that column could be lost. The data in that column will be cast from `Decimal(12,2)` to `Integer`.
  - Made the column `groupId` on table `Service` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Service" ALTER COLUMN "fromPrice" SET DATA TYPE INTEGER,
ALTER COLUMN "groupId" SET NOT NULL;

-- AlterTable
ALTER TABLE "ServiceDuration" ALTER COLUMN "priceFactor" SET DEFAULT 1000,
ALTER COLUMN "priceFactor" SET DATA TYPE INTEGER;

-- AlterTable
ALTER TABLE "ServicePriceTier" ALTER COLUMN "basePrice" SET DATA TYPE INTEGER,
ALTER COLUMN "extraMarketplacePrice" SET DEFAULT 0,
ALTER COLUMN "extraMarketplacePrice" SET DATA TYPE INTEGER;
