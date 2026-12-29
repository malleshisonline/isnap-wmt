-- CreateEnum
CREATE TYPE "PricingBasis" AS ENUM ('FLAT', 'PER_MARKETPLACE', 'PER_SKU', 'GMV_COMMISSION');

-- CreateEnum
CREATE TYPE "BillingCycle" AS ENUM ('ONE_TIME', 'MONTHLY');

-- CreateEnum
CREATE TYPE "ServiceOrderStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'AGREED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChargeType" AS ENUM ('ONE_TIME', 'MONTHLY', 'REFUNDABLE_DEPOSIT');

-- AlterTable
ALTER TABLE "Agreement" ADD COLUMN     "orderId" TEXT;

-- AlterTable
ALTER TABLE "Marketplace" ADD COLUMN     "segmentId" TEXT;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN     "gstRateBps" INTEGER,
ADD COLUMN     "inclusions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "turnaround" TEXT;

-- AlterTable
ALTER TABLE "ServiceMarketplace" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "MarketplaceSegment" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketplaceSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingPlan" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "basis" "PricingBasis" NOT NULL,
    "billingCycle" "BillingCycle" NOT NULL,
    "termMonths" INTEGER,
    "depositAmount" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingRate" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "segmentId" TEXT,
    "unitAmount" INTEGER NOT NULL,
    "turnaround" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CommissionSlab" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "minMonthlyGmv" BIGINT NOT NULL,
    "commissionBps" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CommissionSlab_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOrder" (
    "id" TEXT NOT NULL,
    "sellerProfileId" TEXT NOT NULL,
    "status" "ServiceOrderStatus" NOT NULL DEFAULT 'DRAFT',
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "serviceName" TEXT,
    "planName" TEXT,
    "termMonths" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOrderItemMarketplace" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "marketplaceId" TEXT NOT NULL,
    "skuCount" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceOrderItemMarketplace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOrderCharge" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "orderItemMarketplaceId" TEXT,
    "type" "ChargeType" NOT NULL,
    "description" TEXT NOT NULL,
    "unitAmount" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,
    "gstRateBps" INTEGER NOT NULL,
    "gstAmount" BIGINT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceOrderCharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceOrderCommissionSlab" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "minMonthlyGmv" BIGINT NOT NULL,
    "commissionBps" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceOrderCommissionSlab_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceSegment_code_key" ON "MarketplaceSegment"("code");

-- CreateIndex
CREATE UNIQUE INDEX "MarketplaceSegment_name_key" ON "MarketplaceSegment"("name");

-- CreateIndex
CREATE UNIQUE INDEX "PricingPlan_serviceId_code_key" ON "PricingPlan"("serviceId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "PricingPlan_id_serviceId_key" ON "PricingPlan"("id", "serviceId");

-- CreateIndex
CREATE INDEX "PricingRate_segmentId_idx" ON "PricingRate"("segmentId");

-- CreateIndex
CREATE UNIQUE INDEX "PricingRate_planId_segmentId_key" ON "PricingRate"("planId", "segmentId");

-- CreateIndex
CREATE UNIQUE INDEX "CommissionSlab_planId_minMonthlyGmv_key" ON "CommissionSlab"("planId", "minMonthlyGmv");

-- CreateIndex
CREATE INDEX "ServiceOrder_sellerProfileId_status_idx" ON "ServiceOrder"("sellerProfileId", "status");

-- CreateIndex
CREATE INDEX "ServiceOrderItem_serviceId_idx" ON "ServiceOrderItem"("serviceId");

-- CreateIndex
CREATE INDEX "ServiceOrderItem_planId_idx" ON "ServiceOrderItem"("planId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceOrderItem_orderId_serviceId_key" ON "ServiceOrderItem"("orderId", "serviceId");

-- CreateIndex
CREATE INDEX "ServiceOrderItemMarketplace_marketplaceId_idx" ON "ServiceOrderItemMarketplace"("marketplaceId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceOrderItemMarketplace_orderItemId_marketplaceId_key" ON "ServiceOrderItemMarketplace"("orderItemId", "marketplaceId");

-- CreateIndex
CREATE INDEX "ServiceOrderCharge_orderItemId_idx" ON "ServiceOrderCharge"("orderItemId");

-- CreateIndex
CREATE INDEX "ServiceOrderCharge_orderItemMarketplaceId_idx" ON "ServiceOrderCharge"("orderItemMarketplaceId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceOrderCommissionSlab_orderItemId_minMonthlyGmv_key" ON "ServiceOrderCommissionSlab"("orderItemId", "minMonthlyGmv");

-- CreateIndex
CREATE INDEX "Agreement_orderId_idx" ON "Agreement"("orderId");

-- CreateIndex
CREATE INDEX "Marketplace_segmentId_idx" ON "Marketplace"("segmentId");

-- CreateIndex
CREATE INDEX "ServiceMarketplace_marketplaceId_idx" ON "ServiceMarketplace"("marketplaceId");

-- AddForeignKey
ALTER TABLE "Marketplace" ADD CONSTRAINT "Marketplace_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "MarketplaceSegment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingPlan" ADD CONSTRAINT "PricingPlan_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingRate" ADD CONSTRAINT "PricingRate_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PricingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PricingRate" ADD CONSTRAINT "PricingRate_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "MarketplaceSegment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CommissionSlab" ADD CONSTRAINT "CommissionSlab_planId_fkey" FOREIGN KEY ("planId") REFERENCES "PricingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrder" ADD CONSTRAINT "ServiceOrder_sellerProfileId_fkey" FOREIGN KEY ("sellerProfileId") REFERENCES "SellerProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderItem" ADD CONSTRAINT "ServiceOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ServiceOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderItem" ADD CONSTRAINT "ServiceOrderItem_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderItem" ADD CONSTRAINT "ServiceOrderItem_planId_serviceId_fkey" FOREIGN KEY ("planId", "serviceId") REFERENCES "PricingPlan"("id", "serviceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderItemMarketplace" ADD CONSTRAINT "ServiceOrderItemMarketplace_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "ServiceOrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderItemMarketplace" ADD CONSTRAINT "ServiceOrderItemMarketplace_marketplaceId_fkey" FOREIGN KEY ("marketplaceId") REFERENCES "Marketplace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderCharge" ADD CONSTRAINT "ServiceOrderCharge_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "ServiceOrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderCharge" ADD CONSTRAINT "ServiceOrderCharge_orderItemMarketplaceId_fkey" FOREIGN KEY ("orderItemMarketplaceId") REFERENCES "ServiceOrderItemMarketplace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceOrderCommissionSlab" ADD CONSTRAINT "ServiceOrderCommissionSlab_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "ServiceOrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Agreement" ADD CONSTRAINT "Agreement_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "ServiceOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules Prisma cannot express in the schema
-- One default rate per plan
CREATE UNIQUE INDEX "PricingRate_one_default_per_plan"
  ON "PricingRate" ("planId") WHERE "segmentId" IS NULL;

-- One draft order per seller
CREATE UNIQUE INDEX "ServiceOrder_one_draft_per_seller"
  ON "ServiceOrder" ("sellerProfileId") WHERE "status" = 'DRAFT';

-- At most one live agreement per order
CREATE UNIQUE INDEX "Agreement_one_live_per_order"
  ON "Agreement" ("orderId") WHERE "status" IN ('PENDING', 'SIGNED');
