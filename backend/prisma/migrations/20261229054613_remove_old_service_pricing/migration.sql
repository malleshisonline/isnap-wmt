/*
  Warnings:

  - You are about to drop the column `type` on the `Marketplace` table. All the data in the column will be lost.
  - You are about to drop the column `fromPrice` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `imagePricePerImage` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `imagesPerProduct` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `pricingModel` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `taxRate` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `unitPrice` on the `Service` table. All the data in the column will be lost.
  - You are about to drop the column `price` on the `ServiceMarketplace` table. All the data in the column will be lost.
  - You are about to drop the `SellerService` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ServiceDuration` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ServicePriceTier` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `ServiceSalesBand` table. If the table is not empty, all the data it contains will be lost.
  - Made the column `segmentId` on table `Marketplace` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "SellerService" DROP CONSTRAINT "SellerService_sellerProfileId_fkey";

-- DropForeignKey
ALTER TABLE "SellerService" DROP CONSTRAINT "SellerService_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "ServiceDuration" DROP CONSTRAINT "ServiceDuration_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "ServicePriceTier" DROP CONSTRAINT "ServicePriceTier_serviceId_fkey";

-- DropForeignKey
ALTER TABLE "ServiceSalesBand" DROP CONSTRAINT "ServiceSalesBand_serviceId_fkey";

-- AlterTable
ALTER TABLE "Marketplace" DROP COLUMN "type",
ALTER COLUMN "segmentId" SET NOT NULL;

-- AlterTable
ALTER TABLE "Service" DROP COLUMN "fromPrice",
DROP COLUMN "imagePricePerImage",
DROP COLUMN "imagesPerProduct",
DROP COLUMN "pricingModel",
DROP COLUMN "taxRate",
DROP COLUMN "unitPrice";

-- AlterTable
ALTER TABLE "ServiceMarketplace" DROP COLUMN "price";

-- DropTable
DROP TABLE "SellerService";

-- DropTable
DROP TABLE "ServiceDuration";

-- DropTable
DROP TABLE "ServicePriceTier";

-- DropTable
DROP TABLE "ServiceSalesBand";

-- DropEnum
DROP TYPE "MarketplaceType";

-- DropEnum
DROP TYPE "PricingModel";
