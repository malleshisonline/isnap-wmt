import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role, AccountStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';
import { seedAccessControl } from './seed-access.js';

const adapter = new PrismaPg({ connectionString: env.databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeded access control:', await seedAccessControl(prisma));

  // Default password for all seeded accounts: "Password@123"
  const defaultPasswordHash = await bcrypt.hash('Password@123', 10);

  // 1. ADMIN (no Employee row needed)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@isnap.local' },
    update: {},
    create: {
      name: 'System Admin',
      email: 'admin@isnap.local',
      passwordHash: defaultPasswordHash,
      role: Role.ADMIN,
      accountStatus: AccountStatus.ACTIVE,
      emailVerifiedAt: new Date(),
    },
  });

  // 2. DEPARTMENT (created first, without a manager, because Employee
  //    needs a departmentId and Department.managerId is set afterwards)
  const department = await prisma.department.upsert({
    where: { name: 'KAM' },
    update: {},
    create: {
      name: 'KAM',
      description: 'Key account management department',
    },
  });

  // 3. MANAGER user + Employee row in the department
  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@isnap.local' },
    update: {},
    create: {
      name: 'Ravi Kumar',
      email: 'manager@isnap.local',
      passwordHash: defaultPasswordHash,
      role: Role.MANAGER,
      accountStatus: AccountStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      employee: {
        create: {
          employeeCode: 'MGR-001',
          designation: 'Manager',
          departmentId: department.id,
        },
      },
    },
    include: { employee: true },
  });

  // 4. Make that employee the department's manager. Skipped if the department already has a
  //    manager or the employee manages another one (a person can manage only one department).
  const managed = await prisma.department.findUnique({
    where: { managerId: managerUser.employee.id },
  });
  if (!managed && !department.managerId) {
    await prisma.department.update({
      where: { id: department.id },
      data: { managerId: managerUser.employee.id },
    });
  }

  // 5. SELLER + SellerProfile (managed by the manager's Employee row)
  const sellerUser = await prisma.user.upsert({
    where: { email: 'seller@isnap.local' },
    update: {},
    create: {
      name: 'Ananya Sharma',
      email: 'seller@isnap.local',
      passwordHash: defaultPasswordHash,
      role: Role.SELLER,
      accountStatus: AccountStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      sellerProfile: {
        create: {
          businessName: 'Deccan Traders Pvt Ltd',
          sellerName: 'Ananya Sharma',
          mobileNumber: '9876543210',
          contactEmail: 'contact@deccantraders.local',
          spocName: 'Vikram Reddy',
          spocMobileNumber: '9876543211',
          state: 'Telangana',
          city: 'Hyderabad',
          gstNumber: '36AAACD1234F1Z5',
          address: 'Plot 42, HITEC City, Hyderabad',
          isContracted: true,
          contractedAt: new Date(),
          managerId: managerUser.employee.id,
        },
      },
    },
    include: { sellerProfile: true },
  });

  // 6. EMPLOYEE user + Employee row in the same department
  const employeeUser = await prisma.user.upsert({
    where: { email: 'employee@isnap.local' },
    update: {},
    create: {
      name: 'Karthik Rao',
      email: 'employee@isnap.local',
      passwordHash: defaultPasswordHash,
      role: Role.EMPLOYEE,
      accountStatus: AccountStatus.ACTIVE,
      emailVerifiedAt: new Date(),
      employee: {
        create: {
          employeeCode: 'EMP-001',
          designation: 'Employee',
          departmentId: department.id,
        },
      },
    },
    include: { employee: true },
  });

  // 7. Assign the employee to the seller (safe to re-run)
  await prisma.sellerAssignment.upsert({
    where: {
      sellerId_employeeId: {
        sellerId: sellerUser.sellerProfile.id,
        employeeId: employeeUser.employee.id,
      },
    },
    update: {},
    create: {
      sellerId: sellerUser.sellerProfile.id,
      employeeId: employeeUser.employee.id,
    },
  });

  console.log('Seeded users:', {
    admin: admin.email,
    manager: managerUser.email,
    seller: sellerUser.email,
    employee: employeeUser.email,
  });
  console.log('Seeded department:', { id: department.id, name: department.name });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });