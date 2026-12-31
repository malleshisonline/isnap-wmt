-- CreateEnum
CREATE TYPE "ProductSubmissionType" AS ENUM ('FILE', 'DRIVE_LINK');

-- CreateTable
CREATE TABLE "ProductSubmission" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "type" "ProductSubmissionType" NOT NULL,
    "url" TEXT,
    "publicId" TEXT,
    "fileName" TEXT,
    "bytes" INTEGER,
    "note" TEXT,
    "removedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProductSubmission_sellerProfileId_createdAt_idx" ON "ProductSubmission"("sellerProfileId", "createdAt");

-- AddForeignKey
ALTER TABLE "ProductSubmission" ADD CONSTRAINT "ProductSubmission_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

