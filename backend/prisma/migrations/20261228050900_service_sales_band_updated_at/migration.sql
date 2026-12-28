-- 20261226063131_service_pricing_model runs before this table exists, so the change is made here.
-- Safe where the default is already gone.
-- AlterTable
ALTER TABLE "ServiceSalesBand" ALTER COLUMN "updatedAt" DROP DEFAULT;
