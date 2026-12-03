import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  // 1. Super admin
  const email = process.env.SEED_ADMIN_EMAIL;
  const passwordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 10);

  await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name: 'Super Admin',
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
      emailVerified: true,
    },
  });

  // 2. States
  const states = [
    'Telangana', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu',
    'Maharashtra', 'Delhi', 'Gujarat', 'Kerala',
  ];
  for (const name of states) {
    await prisma.state.upsert({ where: { name }, update: {}, create: { name } });
  }

  // 3. Teams (placeholders: replace with your real teams)
  const teamNames = ['Cataloging Team', 'Photography Team'];
  const teams = {};
  for (const name of teamNames) {
    teams[name] = await prisma.team.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} (placeholder)` },
    });
  }

  // 4. Services (placeholders: replace with your real services)
  const services = [
    { name: 'Product Cataloging', serviceCode: 'CATALOG', team: 'Cataloging Team' },
    { name: 'Product Photography', serviceCode: 'PHOTO', team: 'Photography Team' },
  ];
  for (const s of services) {
    await prisma.service.upsert({
      where: { name: s.name },
      update: {},
      create: {
        name: s.name,
        serviceCode: s.serviceCode,
        teamId: teams[s.team].id,
      },
    });
  }

  console.log('Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());