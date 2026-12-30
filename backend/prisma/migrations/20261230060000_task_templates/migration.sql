-- CreateEnum
CREATE TYPE "TaskPriority" AS ENUM ('HIGH', 'MEDIUM', 'LOW');

-- CreateEnum
CREATE TYPE "TaskScope" AS ENUM ('PER_SERVICE', 'PER_MARKETPLACE');

-- CreateEnum
CREATE TYPE "TaskRepeat" AS ENUM ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY');

-- CreateTable
CREATE TABLE "TaskTemplate" (
    "id" TEXT NOT NULL,
    "serviceId" TEXT NOT NULL,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "activeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskDefinition" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "instructions" TEXT,
    "priority" "TaskPriority" NOT NULL DEFAULT 'MEDIUM',
    "dueDays" INTEGER NOT NULL,
    "scope" "TaskScope" NOT NULL,
    "repeat" "TaskRepeat" NOT NULL DEFAULT 'NONE',
    "weekDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "monthDay" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "status" "MasterStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskDefinition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskDefinitionMarketplace" (
    "definitionId" TEXT NOT NULL,
    "marketplaceId" TEXT NOT NULL,

    CONSTRAINT "TaskDefinitionMarketplace_pkey" PRIMARY KEY ("definitionId","marketplaceId")
);

-- CreateIndex
CREATE UNIQUE INDEX "TaskTemplate_activeKey_key" ON "TaskTemplate"("activeKey");

-- CreateIndex
CREATE INDEX "TaskTemplate_serviceId_idx" ON "TaskTemplate"("serviceId");

-- CreateIndex
CREATE INDEX "TaskDefinition_templateId_idx" ON "TaskDefinition"("templateId");

-- CreateIndex
CREATE INDEX "TaskDefinitionMarketplace_marketplaceId_idx" ON "TaskDefinitionMarketplace"("marketplaceId");

-- AddForeignKey
ALTER TABLE "TaskTemplate" ADD CONSTRAINT "TaskTemplate_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskDefinition" ADD CONSTRAINT "TaskDefinition_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "TaskTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskDefinitionMarketplace" ADD CONSTRAINT "TaskDefinitionMarketplace_definitionId_fkey" FOREIGN KEY ("definitionId") REFERENCES "TaskDefinition"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskDefinitionMarketplace" ADD CONSTRAINT "TaskDefinitionMarketplace_marketplaceId_fkey" FOREIGN KEY ("marketplaceId") REFERENCES "Marketplace"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- New permissions. The seed gives grants only to roles it creates, so existing databases get them here.
INSERT INTO "Permission" ("id", "key", "module", "action", "label", "isSystem", "updatedAt")
VALUES
    (gen_random_uuid()::text, 'task-templates.view', 'task-templates', 'view', 'View task templates', true, CURRENT_TIMESTAMP),
    (gen_random_uuid()::text, 'task-templates.edit', 'task-templates', 'edit', 'Create and edit task templates', true, CURRENT_TIMESTAMP)
ON CONFLICT DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "scope", "updatedAt")
SELECT r."id", p."id", 'DEPARTMENT', CURRENT_TIMESTAMP
FROM "AppRole" AS r
CROSS JOIN "Permission" AS p
WHERE r."isSystem" AND r."accountType" = 'MANAGER' AND p."module" = 'task-templates'
ON CONFLICT DO NOTHING;
