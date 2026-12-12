import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, Role, AccountStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { env } from '../src/config/env.js';

const adapter = new PrismaPg({ connectionString: env.databaseUrl });
const prisma = new PrismaClient({ adapter });

async function main() {
  // Default password for all seeded accounts: "Password@123"
  const defaultPasswordHash = await bcrypt.hash('Password@123', 10);

  // 1. ADMIN (no separate profile table in schema)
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

  // 2. MANAGER + TeamManager profile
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
      teamManager: {
        create: {
          managerCode: 'MGR-001',
          department: 'KAM',
        },
      },
    },
    include: { teamManager: true },
  });

  // 3. TEAM (managed by the TeamManager above)
  const team = await prisma.team.upsert({
    where: { name: 'KAM Team' },
    update: {},
    create: {
      name: 'KAM Team',
      description: 'Key account management team',
      teamManagerId: managerUser.teamManager?.id,
    },
  });

  // 4. SELLER + SellerProfile (linked to TeamManager)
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
          managerId: managerUser.teamManager?.id,
        },
      },
    },
    include: { sellerProfile: true },
  });

  // 5. EMPLOYEE + TeamMembers profile (in the team, assigned to the seller)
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
      teamMember: {
        create: {
          employeeCode: 'EMP-001',
          department: 'Catalog & Fulfillment',
          designation: 'Account Executive',
          teamId: team.id,
          sellerId: sellerUser.sellerProfile?.id,
        },
      },
    },
    include: { teamMember: true },
  });

  console.log('Seeded users:', {
    admin: admin.email,
    manager: managerUser.email,
    seller: sellerUser.email,
    employee: employeeUser.email,
  });
  console.log('Seeded team:', { id: team.id, name: team.name });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });