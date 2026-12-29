-- CreateEnum
CREATE TYPE "MonthlyBillStatus" AS ENUM ('DUE', 'PAID', 'CANCELLED');

-- AlterTable
ALTER TABLE "EmailOutbox" ADD COLUMN "dedupeKey" TEXT;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "billId" TEXT;

-- CreateTable
CREATE TABLE "MonthlyBill" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "periodStart" DATE NOT NULL,
    "periodEnd" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "amount" INTEGER NOT NULL,
    "gstAmount" INTEGER NOT NULL,
    "totalAmount" INTEGER NOT NULL,
    "status" "MonthlyBillStatus" NOT NULL DEFAULT 'DUE',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlyBill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MonthlyBill_orderId_number_key" ON "MonthlyBill"("orderId", "number");
CREATE INDEX "MonthlyBill_sellerProfileId_idx" ON "MonthlyBill"("sellerProfileId");
CREATE INDEX "MonthlyBill_status_dueDate_idx" ON "MonthlyBill"("status", "dueDate");
CREATE INDEX "Payment_billId_idx" ON "Payment"("billId");
CREATE UNIQUE INDEX "EmailOutbox_dedupeKey_key" ON "EmailOutbox"("dedupeKey");

-- AddForeignKey
ALTER TABLE "MonthlyBill" ADD CONSTRAINT "MonthlyBill_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MonthlyBill" ADD CONSTRAINT "MonthlyBill_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ServiceOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "MonthlyBill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Sellers who signed before this change were still shown as "Not contracted"
UPDATE "SellerProfile" AS p
SET "isContracted" = true, "contractedAt" = COALESCE(p."contractedAt", a."signedAt")
FROM "SellerOnboarding" AS o
JOIN "Agreement" AS a ON a."onboardingId" = o."id" AND a."status" = 'SIGNED'
WHERE o."sellerProfileId" = p."id" AND p."isContracted" = false;
