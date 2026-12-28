-- ServiceSalesBand is only created later, in 20261226111700_service_pricing_models, so on a new
-- database this must do nothing. 20261228050900_service_sales_band_updated_at makes the change there.
-- AlterTable
ALTER TABLE IF EXISTS "ServiceSalesBand" ALTER COLUMN "updatedAt" DROP DEFAULT;
