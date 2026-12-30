-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "followUpMode" "FollowUpMode",
ADD COLUMN     "statusChangedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "LeadFollowUp" ADD COLUMN     "nextMode" "FollowUpMode";

