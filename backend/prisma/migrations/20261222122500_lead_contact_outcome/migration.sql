CREATE TYPE "LeadContactOutcome" AS ENUM (
  'INTERESTED',
  'NOT_INTERESTED',
  'FOLLOW_UP_REQUIRED'
);

ALTER TABLE "Lead"
ADD COLUMN "contactOutcome" "LeadContactOutcome";

UPDATE "Lead"
SET
  "status" = 'CONTACTED',
  "contactOutcome" = 'FOLLOW_UP_REQUIRED'
WHERE "status" = 'FOLLOW_UP';

ALTER TABLE "Lead"
ALTER COLUMN "status" DROP DEFAULT;

ALTER TYPE "LeadStatus" RENAME TO "LeadStatus_old";

CREATE TYPE "LeadStatus" AS ENUM ('NEW', 'CONTACTED', 'WON', 'LOST');

ALTER TABLE "Lead"
ALTER COLUMN "status" TYPE "LeadStatus"
USING ("status"::text::"LeadStatus");

ALTER TABLE "Lead"
ALTER COLUMN "status" SET DEFAULT 'NEW';

DROP TYPE "LeadStatus_old";
