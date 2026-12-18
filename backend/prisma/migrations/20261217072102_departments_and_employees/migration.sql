-- Migration: Team -> Department, TeamMembers + TeamManager -> Employee
-- Existing TeamMembers / TeamManager ids are reused as Employee ids, so
-- SellerProfile.managerId values stay valid without any remapping.

BEGIN;

-- 1. Rename Team -> Department (and its constraint/index names so Prisma sees no drift)
ALTER TABLE "Team" RENAME TO "Department";
ALTER TABLE "Department" RENAME CONSTRAINT "Team_pkey" TO "Department_pkey";
ALTER INDEX "Team_name_key" RENAME TO "Department_name_key";

ALTER TABLE "Department" DROP CONSTRAINT "Team_teamManagerId_fkey";
ALTER TABLE "Department" RENAME COLUMN "teamManagerId" TO "managerId";
ALTER INDEX "Team_teamManagerId_key" RENAME TO "Department_managerId_key";

-- 2. Lead.teamId -> departmentId
ALTER TABLE "Lead" RENAME COLUMN "teamId" TO "departmentId";
ALTER TABLE "Lead" RENAME CONSTRAINT "Lead_teamId_fkey" TO "Lead_departmentId_fkey";
ALTER INDEX "Lead_teamId_idx" RENAME TO "Lead_departmentId_idx";

-- 3. Service.teamId -> departmentId
ALTER TABLE "Service" RENAME COLUMN "teamId" TO "departmentId";
ALTER TABLE "Service" RENAME CONSTRAINT "Service_teamId_fkey" TO "Service_departmentId_fkey";
ALTER INDEX "Service_teamId_idx" RENAME TO "Service_departmentId_idx";

-- 4. Fallback department for rows that had no team
INSERT INTO "Department" ("id", "name", "description", "updatedAt")
VALUES ('dept_unassigned', 'Unassigned', 'Migrated records that had no team', CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;

-- 5. Create Employee
CREATE TABLE "Employee" (
  "id"           TEXT NOT NULL,
  "userId"       TEXT NOT NULL,
  "employeeCode" TEXT,
  "designation"  TEXT,
  "departmentId" TEXT NOT NULL,
  "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"    TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Employee_userId_key" ON "Employee"("userId");
CREATE UNIQUE INDEX "Employee_employeeCode_key" ON "Employee"("employeeCode");
CREATE INDEX "Employee_departmentId_idx" ON "Employee"("departmentId");

-- 6. Copy team members (keep their ids)
INSERT INTO "Employee" ("id", "userId", "employeeCode", "designation", "departmentId", "createdAt", "updatedAt")
SELECT m."id", m."userId", m."employeeCode", m."designation",
       COALESCE(m."teamId", (SELECT "id" FROM "Department" WHERE "name" = 'Unassigned')),
       m."createdAt", m."updatedAt"
FROM "TeamMembers" m;

-- 7. Copy team managers (keep their ids); their department is the one they manage
INSERT INTO "Employee" ("id", "userId", "employeeCode", "designation", "departmentId", "createdAt", "updatedAt")
SELECT t."id", t."userId", t."managerCode", NULL,
       COALESCE(
         (SELECT d."id" FROM "Department" d WHERE d."managerId" = t."id"),
         (SELECT "id" FROM "Department" WHERE "name" = 'Unassigned')
       ),
       t."createdAt", t."updatedAt"
FROM "TeamManager" t;

-- 8. Employee foreign keys (after data is in)
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_departmentId_fkey"
  FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 9. Department.managerId now points to Employee
ALTER TABLE "Department" ADD CONSTRAINT "Department_managerId_fkey"
  FOREIGN KEY ("managerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 10. SellerProfile.managerId now points to Employee
ALTER TABLE "SellerProfile" DROP CONSTRAINT "SellerProfile_managerId_fkey";
ALTER TABLE "SellerProfile" ADD CONSTRAINT "SellerProfile_managerId_fkey"
  FOREIGN KEY ("managerId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 11. SellerAssignment (replaces TeamMembers.sellerId)
CREATE TABLE "SellerAssignment" (
  "id"         TEXT NOT NULL,
  "sellerId"   TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SellerAssignment_sellerId_employeeId_key" ON "SellerAssignment"("sellerId", "employeeId");
CREATE INDEX "SellerAssignment_employeeId_idx" ON "SellerAssignment"("employeeId");

ALTER TABLE "SellerAssignment" ADD CONSTRAINT "SellerAssignment_sellerId_fkey"
  FOREIGN KEY ("sellerId") REFERENCES "SellerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SellerAssignment" ADD CONSTRAINT "SellerAssignment_employeeId_fkey"
  FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "SellerAssignment" ("id", "sellerId", "employeeId")
SELECT gen_random_uuid()::text, m."sellerId", m."id"
FROM "TeamMembers" m
WHERE m."sellerId" IS NOT NULL;

-- 12. Drop the old tables
DROP TABLE "TeamMembers";
DROP TABLE "TeamManager";

COMMIT;

-- ---------------------------------------------------------------
-- Verification queries (run after COMMIT)
-- ---------------------------------------------------------------
-- Employees still in the fallback department (assign them properly):
--   SELECT e.id, u.name FROM "Employee" e JOIN "User" u ON u.id = e."userId"
--   WHERE e."departmentId" = (SELECT id FROM "Department" WHERE name = 'Unassigned');
--
-- Managers whose department does not match the one they manage (should be 0 rows):
--   SELECT d.id FROM "Department" d JOIN "Employee" e ON e.id = d."managerId"
--   WHERE e."departmentId" <> d.id;
--
-- Users with role MANAGER who manage nothing, and managers whose role is not MANAGER:
--   SELECT u.id, u.name, u.role FROM "User" u JOIN "Employee" e ON e."userId" = u.id
--   LEFT JOIN "Department" d ON d."managerId" = e.id
--   WHERE (u.role = 'MANAGER' AND d.id IS NULL) OR (u.role <> 'MANAGER' AND d.id IS NOT NULL);