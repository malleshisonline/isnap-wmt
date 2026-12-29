-- Amounts move from decimal rupees to integer paise. Existing values are converted, not dropped.
ALTER TABLE "Payment" ALTER COLUMN "amount" SET DATA TYPE INTEGER USING ROUND("amount" * 100)::INTEGER;

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN "activeKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Payment_activeKey_key" ON "Payment"("activeKey");
