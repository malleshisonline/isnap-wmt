-- CreateEnum
CREATE TYPE "BillingType" AS ENUM ('UPFRONT', 'MONTHLY');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('RAZORPAY', 'OFFLINE');

-- CreateEnum
CREATE TYPE "BillStatus" AS ENUM ('ISSUED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'CANCELLED');

-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "billId" TEXT,
ADD COLUMN     "method" "PaymentMethod" NOT NULL DEFAULT 'RAZORPAY',
ADD COLUMN     "receiptFormat" TEXT,
ADD COLUMN     "receiptPublicId" TEXT,
ADD COLUMN     "receiptResourceType" TEXT,
ADD COLUMN     "utrNumber" TEXT,
ALTER COLUMN "agreementId" DROP NOT NULL,
ALTER COLUMN "gatewayOrderId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "SellerService" ADD COLUMN     "billingType" "BillingType" NOT NULL DEFAULT 'UPFRONT',
ADD COLUMN     "ratePerUnit" DECIMAL(12,2),
ADD COLUMN     "unitName" TEXT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "billingType" "BillingType" NOT NULL DEFAULT 'UPFRONT',
ADD COLUMN     "defaultRatePerUnit" DECIMAL(12,2),
ADD COLUMN     "sacCode" TEXT,
ADD COLUMN     "unitName" TEXT;

-- CreateTable
CREATE TABLE "WorkUnitEntry" (
    "id" TEXT NOT NULL,
    "sellerServiceId" TEXT NOT NULL,
    "periodMonth" DATE NOT NULL,
    "units" DECIMAL(12,2) NOT NULL,
    "note" TEXT,
    "enteredById" TEXT NOT NULL,
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkUnitEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bill" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "periodMonth" DATE NOT NULL,
    "status" "BillStatus" NOT NULL DEFAULT 'ISSUED',
    "issueDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueDate" DATE NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "cgstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "taxAmount" DECIMAL(12,2) NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "isInterState" BOOLEAN NOT NULL,
    "placeOfSupplyState" TEXT NOT NULL,
    "supplierSnapshot" JSONB NOT NULL,
    "recipientSnapshot" JSONB NOT NULL,
    "pdfPublicId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillLine" (
    "id" TEXT NOT NULL,
    "billId" TEXT NOT NULL,
    "sellerServiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "sacCode" TEXT,
    "unitName" TEXT NOT NULL,
    "units" DECIMAL(12,2) NOT NULL,
    "ratePerUnit" DECIMAL(12,2) NOT NULL,
    "taxableAmount" DECIMAL(12,2) NOT NULL,
    "taxRate" DECIMAL(5,2) NOT NULL,
    "cgstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "sgstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "igstAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "lineTotal" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "BillLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceSequence" (
    "financialYear" TEXT NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "InvoiceSequence_pkey" PRIMARY KEY ("financialYear")
);

-- CreateIndex
CREATE INDEX "WorkUnitEntry_periodMonth_idx" ON "WorkUnitEntry"("periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "WorkUnitEntry_sellerServiceId_periodMonth_key" ON "WorkUnitEntry"("sellerServiceId", "periodMonth");

-- CreateIndex
CREATE UNIQUE INDEX "Bill_invoiceNumber_key" ON "Bill"("invoiceNumber");

-- CreateIndex
CREATE INDEX "Bill_status_idx" ON "Bill"("status");

-- CreateIndex
CREATE INDEX "Bill_dueDate_idx" ON "Bill"("dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "Bill_sellerProfileId_periodMonth_key" ON "Bill"("sellerProfileId", "periodMonth");

-- CreateIndex
CREATE INDEX "BillLine_billId_idx" ON "BillLine"("billId");

-- CreateIndex
CREATE INDEX "BillLine_sellerServiceId_idx" ON "BillLine"("sellerServiceId");

-- CreateIndex
CREATE INDEX "Payment_billId_idx" ON "Payment"("billId");

-- CreateIndex
CREATE INDEX "Payment_utrNumber_idx" ON "Payment"("utrNumber");

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkUnitEntry" ADD CONSTRAINT "WorkUnitEntry_sellerServiceId_fkey" FOREIGN KEY ("sellerServiceId") REFERENCES "SellerService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkUnitEntry" ADD CONSTRAINT "WorkUnitEntry_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bill" ADD CONSTRAINT "Bill_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillLine" ADD CONSTRAINT "BillLine_billId_fkey" FOREIGN KEY ("billId") REFERENCES "Bill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillLine" ADD CONSTRAINT "BillLine_sellerServiceId_fkey" FOREIGN KEY ("sellerServiceId") REFERENCES "SellerService"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Payment" ADD CONSTRAINT "payment_exactly_one_target"
  CHECK (("agreementId" IS NOT NULL)::int + ("billId" IS NOT NULL)::int = 1);