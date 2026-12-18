/*
  Warnings:

  - You are about to drop the column `addressProofUrl` on the `Employee` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Employee" DROP COLUMN "addressProofUrl",
ADD COLUMN     "addressProofFormat" TEXT,
ADD COLUMN     "addressProofPublicId" TEXT,
ADD COLUMN     "addressProofResourceType" TEXT,
ADD COLUMN     "profilePhotoPublicId" TEXT;
