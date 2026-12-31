// Test data for local development: the Catalog and KAM teams, with their services moved to them.
// Safe to re-run: existing departments, managers and accounts are kept.
import bcrypt from "bcryptjs";
import { env } from "../src/config/env.js";
import { prisma } from "../src/config/db.js";

const PASSWORD = "Password@123"; // same as prisma/seed.js

const TEAMS = [
  {
    name: "Catalog",
    description: "Business launch and catalogue listing",
    services: ["BRAND_LAUNCH", "CATALOGUE_LIVE"],
    manager: ["Priya Nair", "catalog.manager@isnap.local", "CAT-MGR-001"],
    employees: [
      ["Arjun Mehta", "catalog.employee1@isnap.local", "CAT-001"],
      ["Sneha Iyer", "catalog.employee2@isnap.local", "CAT-002"],
      ["Rohit Verma", "catalog.employee3@isnap.local", "CAT-003"],
    ],
  },
  {
    name: "KAM",
    description: "Key account management",
    services: ["KEY_ACCOUNT_MGMT"],
    manager: ["Vikram Singh", "kam.manager@isnap.local", "KAM-MGR-001"],
    employees: [
      ["Divya Menon", "kam.employee1@isnap.local", "KAM-001"],
      ["Farhan Ali", "kam.employee2@isnap.local", "KAM-002"],
      ["Meera Joshi", "kam.employee3@isnap.local", "KAM-003"],
    ],
  },
];

const addMember = (tx, [name, email, employeeCode], role, departmentId, passwordHash) =>
  tx.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role,
      accountStatus: "ACTIVE",
      emailVerifiedAt: new Date(),
      employee: {
        create: { employeeCode, designation: role === "MANAGER" ? "Manager" : "Employee", departmentId },
      },
    },
    include: { employee: true },
  });

async function seedTeam(tx, team, passwordHash) {
  const { name, description } = team;
  const department = await tx.department.upsert({ where: { name }, update: {}, create: { name, description } });

  // A department has one manager, so an existing one is never replaced
  if (!department.managerId) {
    const { employee } = await addMember(tx, team.manager, "MANAGER", department.id, passwordHash);
    await tx.department.update({ where: { id: department.id }, data: { managerId: employee.id } });
  }
  for (const member of team.employees) await addMember(tx, member, "EMPLOYEE", department.id, passwordHash);

  await tx.service.updateMany({
    where: { serviceCode: { in: team.services } },
    data: { departmentId: department.id },
  });
}

async function main() {
  // Everyone knows this password
  if (env.nodeEnv === "production") throw new Error("Test accounts must not be created in production.");

  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  await prisma.$transaction(async (tx) => {
    for (const team of TEAMS) await seedTeam(tx, team, passwordHash);
  }, { timeout: 30_000 });

  const teams = await prisma.department.findMany({
    where: { name: { in: TEAMS.map((team) => team.name) } },
    select: {
      name: true,
      manager: { select: { user: { select: { email: true } } } },
      employees: { select: { user: { select: { email: true } } }, orderBy: { employeeCode: "asc" } },
      services: { select: { name: true } },
    },
  });
  for (const team of teams) {
    console.log(`${team.name}: manager ${team.manager.user.email}`);
    console.log(`  members: ${team.employees.map(({ user }) => user.email).join(", ")}`);
    console.log(`  services: ${team.services.map((service) => service.name).join(", ") || "none (run npm run db:seed:catalog first)"}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
