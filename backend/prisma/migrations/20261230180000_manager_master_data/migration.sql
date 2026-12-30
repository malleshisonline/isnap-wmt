-- Managers only work with their department's task templates (task-templates.*), not with the rest of master data.
-- Custom roles keep what an Admin gave them.
DELETE FROM "RolePermission" AS rp
USING "AppRole" AS r, "Permission" AS p
WHERE rp."roleId" = r."id" AND rp."permissionId" = p."id"
  AND r."isSystem" AND r."accountType" = 'MANAGER' AND p."key" = 'master-data.view';
