-- AlterTable
ALTER TABLE "TaskSchedule" ADD COLUMN     "assigneeId" TEXT,
ADD COLUMN     "assigneeSetById" TEXT,
ADD COLUMN     "checkedOn" DATE;

-- CreateIndex
CREATE INDEX "TaskSchedule_assigneeId_idx" ON "TaskSchedule"("assigneeId");

-- CreateIndex
CREATE INDEX "TaskSchedule_assigneeSetById_idx" ON "TaskSchedule"("assigneeSetById");

-- CreateIndex
CREATE INDEX "TaskSchedule_checkedOn_idx" ON "TaskSchedule"("checkedOn");

-- AddForeignKey
ALTER TABLE "TaskSchedule" ADD CONSTRAINT "TaskSchedule_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskSchedule" ADD CONSTRAINT "TaskSchedule_assigneeSetById_fkey" FOREIGN KEY ("assigneeSetById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

