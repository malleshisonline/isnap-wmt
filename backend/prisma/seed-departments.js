// Seeds the departments with demo staff: one manager and two employees each, plus one HR account.
// Safe to re-run: it only adds what is missing and never changes existing departments, managers
// or accounts. For local development only: every account has the same known password.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env.js';
import { hashPassword } from '../src/utils/password.js';
import { seedAccessControl } from './seed-access.js';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.databaseUrl }) });

const PASSWORD = 'Password@123';
const EMPLOYEES_PER_DEPARTMENT = 2;

// slug = used in the demo emails and employee codes.
// aliases = other names the same department may already have. Names are compared ignoring case.
const DEPARTMENTS = [
  { slug: 'kam', name: 'KAM', label: 'KAM', description: 'Key account management' },
  { slug: 'catalogue', name: 'Catalogue', label: 'Catalogue', aliases: ['catalog'], description: 'Product listing and catalogue work' },
  // The name must start with "Sales": only managers of such a department can create sellers.
  { slug: 'sales', name: 'Sales', label: 'Sales', description: 'Leads and seller onboarding' },
  // seed-catalog.js looks for "tech team", so keep that name.
  { slug: 'tech', name: 'tech team', label: 'Tech', aliases: ['tech'], description: 'Websites and technology' },
  { slug: 'marketing', name: 'Digital Marketing', label: 'Digital Marketing', description: 'Ads, SEO and social media' },
];

const HR = { slug: 'hr', name: 'HR', label: 'HR', aliases: ['human resources'], description: 'Team members and hiring' };
const HR_PERMISSIONS = ['teams.view', 'teams.create', 'teams.edit', 'teams.delete'];

async function findOrCreateDepartment({ name, aliases = [], description }) {
  const existing = await prisma.department.findFirst({
    where: { OR: [name, ...aliases].map((n) => ({ name: { equals: n, mode: 'insensitive' } })) },
  });
  return existing ?? prisma.department.create({ data: { name, description } });
}

// Returns the account's Employee row.
async function findOrCreateStaff({ name, email, employeeCode, role, departmentId, appRoleId, passwordHash }) {
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      name,
      email,
      passwordHash,
      role,
      accountStatus: 'ACTIVE',
      emailVerifiedAt: new Date(),
      ...(appRoleId && { appRoleId }),
      employee: {
        create: { employeeCode, designation: role === 'MANAGER' ? 'Manager' : 'Employee', departmentId },
      },
    },
    include: { employee: true },
  });
  return user.employee;
}

async function seedManager(department, { slug, label }, passwordHash) {
  if (department.managerId) return 'kept the existing manager';

  // A manager account that already works here takes the empty seat before a new one is made.
  const unassigned = await prisma.employee.findFirst({
    where: {
      departmentId: department.id,
      managedDepartment: { is: null },
      user: { role: 'MANAGER', accountStatus: 'ACTIVE' },
    },
    include: { user: { select: { email: true } } },
    orderBy: { createdAt: 'asc' },
  });
  const email = unassigned?.user.email ?? `${slug}.manager@isnap.local`;
  const manager = unassigned ?? await findOrCreateStaff({
    name: `${label} Manager`,
    email,
    employeeCode: `${slug.toUpperCase()}-MGR-01`,
    role: 'MANAGER',
    departmentId: department.id,
    passwordHash,
  });

  await prisma.department.update({ where: { id: department.id }, data: { managerId: manager.id } });
  return email;
}

// Uses the HR role Admin already set up, or creates one that can only manage team members.
async function findOrCreateHrRole() {
  const existing = await prisma.appRole.findFirst({
    where: { name: { equals: 'HR', mode: 'insensitive' }, accountType: 'EMPLOYEE' },
  });
  if (existing) return existing;

  const permissions = await prisma.permission.findMany({ where: { key: { in: HR_PERMISSIONS } } });
  return prisma.appRole.create({
    data: {
      name: 'HR',
      description: 'Manages team members in every department',
      accountType: 'EMPLOYEE',
      permissions: { create: permissions.map(({ id }) => ({ permissionId: id, scope: 'ALL' })) },
    },
  });
}

async function main() {
  if (env.nodeEnv === 'production') {
    throw new Error('seed-departments creates accounts with a known password. Do not run it in production.');
  }

  await seedAccessControl(prisma); // the HR role needs the permissions to exist
  const passwordHash = await hashPassword(PASSWORD);
  const summary = [];

  for (const config of DEPARTMENTS) {
    const department = await findOrCreateDepartment(config);
    const manager = await seedManager(department, config, passwordHash);

    const employees = [];
    for (let n = 1; n <= EMPLOYEES_PER_DEPARTMENT; n += 1) {
      const email = `${config.slug}.employee${n}@isnap.local`;
      await findOrCreateStaff({
        name: `${config.label} Employee ${n}`,
        email,
        employeeCode: `${config.slug.toUpperCase()}-EMP-0${n}`,
        role: 'EMPLOYEE',
        departmentId: department.id,
        passwordHash,
      });
      employees.push(email);
    }
    summary.push({ department: department.name, manager, employees: employees.join(', ') });
  }

  const hrDepartment = await findOrCreateDepartment(HR);
  const hrRole = await findOrCreateHrRole();
  await findOrCreateStaff({
    name: 'HR Executive',
    email: 'hr@isnap.local',
    employeeCode: 'HR-EMP-01',
    role: 'EMPLOYEE',
    departmentId: hrDepartment.id,
    appRoleId: hrRole.id,
    passwordHash,
  });
  summary.push({ department: hrDepartment.name, manager: '-', employees: 'hr@isnap.local' });

  console.table(summary);
  console.log(`New accounts use the password ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
