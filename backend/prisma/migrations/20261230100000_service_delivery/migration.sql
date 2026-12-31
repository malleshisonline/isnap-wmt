-- CreateEnum
CREATE TYPE "TaskStatus" AS ENUM ('UNASSIGNED', 'ASSIGNED', 'ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ServiceDelivery" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "generatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceDelivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    "definitionId" TEXT,
    "orderItemMarketplaceId" TEXT,
    "generationKey" TEXT,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "priority" "TaskPriority" NOT NULL,
    "startDate" DATE NOT NULL,
    "dueDate" DATE NOT NULL,
    "status" "TaskStatus" NOT NULL DEFAULT 'UNASSIGNED',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Task_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskSchedule" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "definitionId" TEXT,
    "orderItemMarketplaceId" TEXT,
    "generationKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "priority" "TaskPriority" NOT NULL,
    "dueDays" INTEGER NOT NULL,
    "repeat" "TaskRepeat" NOT NULL,
    "weekDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "monthDay" INTEGER,
    "startDate" DATE NOT NULL,
    "endDate" DATE,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ServiceDelivery_orderItemId_key" ON "ServiceDelivery"("orderItemId");

-- CreateIndex
CREATE INDEX "ServiceDelivery_departmentId_idx" ON "ServiceDelivery"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "Task_generationKey_key" ON "Task"("generationKey");

-- CreateIndex
CREATE INDEX "Task_deliveryId_idx" ON "Task"("deliveryId");

-- CreateIndex
CREATE INDEX "Task_departmentId_status_dueDate_idx" ON "Task"("departmentId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "Task_definitionId_idx" ON "Task"("definitionId");

-- CreateIndex
CREATE INDEX "Task_orderItemMarketplaceId_idx" ON "Task"("orderItemMarketplaceId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskSchedule_generationKey_key" ON "TaskSchedule"("generationKey");

-- CreateIndex
CREATE INDEX "TaskSchedule_deliveryId_idx" ON "TaskSchedule"("deliveryId");

-- CreateIndex
CREATE INDEX "TaskSchedule_definitionId_idx" ON "TaskSchedule"("definitionId");

-- CreateIndex
CREATE INDEX "TaskSchedule_orderItemMarketplaceId_idx" ON "TaskSchedule"("orderItemMarketplaceId");

-- AddForeignKey
ALTER TABLE "ServiceDelivery" ADD CONSTRAINT "ServiceDelivery_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "ServiceOrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDelivery" ADD CONSTRAINT "ServiceDelivery_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceDelivery" ADD CONSTRAINT "ServiceDelivery_generatedById_fkey" FOREIGN KEY ("generatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "ServiceDelivery"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "TaskDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_orderItemMarketplaceId_fkey" FOREIGN KEY ("orderItemMarketplaceId") REFERENCES "ServiceOrderItemMarketplace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSchedule" ADD CONSTRAINT "TaskSchedule_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "ServiceDelivery"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSchedule" ADD CONSTRAINT "TaskSchedule_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "TaskDefinition"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSchedule" ADD CONSTRAINT "TaskSchedule_orderItemMarketplaceId_fkey" FOREIGN KEY ("orderItemMarketplaceId") REFERENCES "ServiceOrderItemMarketplace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

