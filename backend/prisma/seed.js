import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. States
  const states = [
    'Telangana', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu',
    'Maharashtra', 'Delhi', 'Gujarat', 'Kerala',
  ];
  for (const name of states) {
    await prisma.state.upsert({ where: { name }, update: {}, create: { name } });
  }

  // 2. Categories (from the Business Details screen)
  const categories = [
    'Fashion', 'Electronics', 'Grocery and Essentials', 'Skin Care and Beauty',
    'Toys and Games', 'Sunglasses and Frames', 'Home Essentials', 'Fragrances',
  ];
  for (const name of categories) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }

  // 3. Services (placeholders: replace with your real services, prices and durations)
  const services = [
    { name: 'Product Listing and Catalog Upload', code: 'LISTING', cost: 5000, durationDays: 30 },
    { name: 'Banner Design', code: 'BANNER', cost: 5000, durationDays: 25 },
  ];
  for (const s of services) {
    await prisma.service.upsert({
      where: { code: s.code },
      update: {},
      create: s,
    });
  }

  // 4. Admin
  const { SEED_ADMIN_NAME, SEED_ADMIN_EMAIL, SEED_ADMIN_PHONE, SEED_ADMIN_PASSWORD } = process.env;
  if (!SEED_ADMIN_EMAIL || !SEED_ADMIN_PHONE || !SEED_ADMIN_PASSWORD) {
    throw new Error('Set SEED_ADMIN_EMAIL, SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD in .env');
  }

  const passwordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10);

  await prisma.admin.upsert({
    where: { email: SEED_ADMIN_EMAIL },
    update: {},
    create: {
      name: SEED_ADMIN_NAME || 'Admin',
      email: SEED_ADMIN_EMAIL,
      phone: SEED_ADMIN_PHONE,
      passwordHash,
    },
  });

  console.log('Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());