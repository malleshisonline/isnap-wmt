BEGIN;

DO $$
DECLARE
  column_type TEXT;
BEGIN
  SELECT data_type INTO column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'Service'
    AND column_name = 'fromPrice';

  IF column_type = 'numeric' THEN
    ALTER TABLE "Service"
      ALTER COLUMN "fromPrice" TYPE INTEGER
      USING ROUND("fromPrice" * 100)::INTEGER;
  END IF;
END $$;

DO $$
DECLARE
  column_type TEXT;
BEGIN
  SELECT data_type INTO column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'ServicePriceTier'
    AND column_name = 'basePrice';

  IF column_type = 'numeric' THEN
    ALTER TABLE "ServicePriceTier"
      ALTER COLUMN "basePrice" TYPE INTEGER
      USING ROUND("basePrice" * 100)::INTEGER;
  END IF;

  SELECT data_type INTO column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'ServicePriceTier'
    AND column_name = 'extraMarketplacePrice';

  IF column_type = 'numeric' THEN
    ALTER TABLE "ServicePriceTier"
      ALTER COLUMN "extraMarketplacePrice" TYPE INTEGER
      USING ROUND("extraMarketplacePrice" * 100)::INTEGER;
  END IF;
END $$;

DO $$
DECLARE
  column_type TEXT;
BEGIN
  SELECT data_type INTO column_type
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'ServiceDuration'
    AND column_name = 'priceFactor';

  IF column_type = 'numeric' THEN
    ALTER TABLE "ServiceDuration"
      ALTER COLUMN "priceFactor" TYPE INTEGER
      USING ROUND("priceFactor" * 1000)::INTEGER;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Service" WHERE "groupId" IS NULL) THEN
    RAISE EXCEPTION 'Assign every Service to a ServiceGroup before making groupId required';
  END IF;
END $$;

ALTER TABLE "Service"
  ALTER COLUMN "groupId" SET NOT NULL;

ALTER TABLE "ServicePriceTier"
  ALTER COLUMN "extraMarketplacePrice" SET DEFAULT 0;

ALTER TABLE "ServiceDuration"
  ALTER COLUMN "priceFactor" SET DEFAULT 1000;

COMMIT;
