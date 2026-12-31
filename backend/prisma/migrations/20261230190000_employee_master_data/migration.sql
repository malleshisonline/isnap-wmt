-- Employees don't work with master data. Custom roles keep what an Admin gave them.
DELETE FROM "RolePermission" AS rp
USING "AppRole" AS r, "Permission" AS p
WHERE rp."roleId" = r."id" AND rp."permissionId" = p."id"
  AND r."isSystem" AND r."accountType" = 'EMPLOYEE' AND p."key" = 'master-data.view';
