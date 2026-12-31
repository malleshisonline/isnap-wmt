// Role × endpoint permission matrix (CLAUDE.md §6, §12).
// Each staff role gets a test role with exactly the default grants from permissions.catalog.js,
// so the expectations below don't depend on edits Admin made to the system roles in this DB.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import app from '../app.js';
import { prisma } from '../config/db.js';
import { DEFAULT_GRANTS } from './permissions.catalog.js';
import { invalidateAccessCache } from './permissions.js';
import { createSeller } from '../modules/seller/staff/staff.service.js';
import { api, loginAs, makeUser, TEST_PASSWORD } from '../test/helpers.js';

const tag = `m${Date.now()}`;
const created = { users: [], departments: [], roles: [], leads: [] };
const agents = {};
const u = {};
const fx = {};
let sales, tech, roles;

const createRole = async (accountType, extraGrants = {}) => {
  const grants = { ...DEFAULT_GRANTS[accountType], ...extraGrants };
  const keys = Object.keys(grants);
  const permissions = await prisma.permission.findMany({ where: { key: { in: keys } } });
  const role = await prisma.appRole.create({
    data: {
      name: `Matrix ${accountType}${Object.keys(extraGrants).length ? ' Portal' : ''} ${tag}`,
      accountType,
      permissions: {
        create: permissions.map((p) => ({ permissionId: p.id, scope: grants[p.key] })),
      },
    },
  });
  created.roles.push(role.id);
  return role;
};

const makeLead = async (name, departmentId, createdById, assignedToId = null, extra = {}) => {
  const lead = await prisma.lead.create({
    data: {
      customerName: `${name} ${tag}`,
      phone: `9${String(Date.now()).slice(-9)}`,
      email: `${name.toLowerCase()}.${tag}@lead.local`,
      departmentId,
      createdById,
      assignedToId,
      ...extra,
    },
  });
  created.leads.push(lead.id);
  return lead;
};

const sellerProfileData = (name, extra = {}) => ({
  businessName: `${name} ${tag}`,
  sellerName: name,
  mobileNumber: '9876543210',
  contactEmail: `${name.toLowerCase()}.${tag}@seller.local`,
  spocName: name,
  spocMobileNumber: '9876543210',
  state: 'Telangana',
  city: 'Hyderabad',
  gstNumber: `${name}${tag}`.toUpperCase().slice(0, 30),
  ...extra,
});

const makeSeller = async (name, leadId, managerId = null) => {
  const user = await prisma.user.create({
    data: {
      name: `${name} ${tag}`,
      email: `${name.toLowerCase()}.${tag}@seller.local`,
      role: 'SELLER',
      accountStatus: 'INVITED',
      sellerProfile: { create: sellerProfileData(name, { leadId, managerId }) },
    },
  });
  created.users.push(user.id);
  return user;
};

const send = (who, method, path, body) => {
  const agent = who === 'anon' ? request(app) : agents[who];
  const req = agent[method.toLowerCase()](`${api}${path}`);
  return body ? req.send(body) : req;
};

const idsOf = (res, key) => (res.body[key] ?? []).map((row) => row.id);

beforeAll(async () => {
  sales = await prisma.department.create({ data: { name: `Sales ${tag}` } });
  tech = await prisma.department.create({ data: { name: `Tech ${tag}` } });
  created.departments.push(sales.id, tech.id);

  roles = {
    MANAGER: await createRole('MANAGER'),
    PORTAL_MANAGER: await createRole('MANAGER', { 'sellers.create': 'DEPARTMENT' }),
    EMPLOYEE: await createRole('EMPLOYEE'),
    SELLER: await createRole('SELLER'),
  };
  invalidateAccessCache();

  const track = created.users;
  u.admin = await makeUser({ name: 'Admin', role: 'ADMIN', tag, track });
  u.manager = await makeUser({ name: 'Manager', role: 'MANAGER', tag, departmentId: sales.id, appRoleId: roles.MANAGER.id, track });
  u.portalManager = await makeUser({ name: 'PortalManager', role: 'MANAGER', tag, departmentId: sales.id, appRoleId: roles.PORTAL_MANAGER.id, track });
  u.techPortalManager = await makeUser({ name: 'TechPortalManager', role: 'MANAGER', tag, departmentId: tech.id, appRoleId: roles.PORTAL_MANAGER.id, track });
  u.employee = await makeUser({ name: 'Employee', role: 'EMPLOYEE', tag, departmentId: sales.id, appRoleId: roles.EMPLOYEE.id, track });
  u.techEmployee = await makeUser({ name: 'TechEmp', role: 'EMPLOYEE', tag, departmentId: tech.id, appRoleId: roles.EMPLOYEE.id, track });
  u.seller = await makeUser({ name: 'SellerUser', role: 'SELLER', tag, appRoleId: roles.SELLER.id, track });
  // A seller can only log in once their seller profile exists.
  await prisma.sellerProfile.create({ data: { userId: u.seller.id, ...sellerProfileData('SellerUser') } });

  for (const who of Object.keys(u)) agents[who] = await loginAs(u[who]);

  // Leads belong to whoever they are assigned to: OWN = assigned to me,
  // DEPARTMENT = assigned to someone in my department. The lead's own departmentId is ignored.
  fx.empLead = await makeLead('EmpLead', sales.id, u.admin.id, u.employee.employee.id);
  fx.empCreatedLead = await makeLead('EmpCreated', sales.id, u.employee.id); // created by them, not assigned
  fx.mgrLead = await makeLead('MgrLead', sales.id, u.admin.id, u.manager.employee.id);
  const wonLead = { status: 'WON', contactOutcome: 'INTERESTED', convertedAt: new Date() };
  fx.portalLead = await makeLead('PortalLead', sales.id, u.admin.id, u.portalManager.employee.id, wonLead);
  fx.adminPortalLead = await makeLead('AdminPortalLead', sales.id, u.admin.id, u.portalManager.employee.id, wonLead);
  fx.techLead = await makeLead('TechLead', tech.id, u.admin.id, u.techEmployee.employee.id, wonLead);
  fx.unassignedLead = await makeLead('Unassigned', null, u.admin.id); // e.g. a fresh import
  fx.salesSourceLead = await makeLead('SalesSrc', sales.id, u.admin.id, u.manager.employee.id);
  fx.techSourceLead = await makeLead('TechSrc', tech.id, u.admin.id, u.techEmployee.employee.id);

  // Sellers: one from a Sales lead, one from a Tech lead managed by the Sales employee.
  fx.salesSeller = await makeSeller('SalesSeller', fx.salesSourceLead.id);
  fx.techSeller = await makeSeller('TechSeller', fx.techSourceLead.id, u.employee.employee.id);
});

afterAll(async () => {
  await prisma.departmentModule.deleteMany({ where: { departmentId: { in: created.departments } } });
  await prisma.user.updateMany({ where: { id: { in: created.users } }, data: { appRoleId: null } });
  // Test-only rows written by the test admin (role grid changes).
  await prisma.auditLog.deleteMany({ where: { actorId: u.admin?.id } });
  await prisma.emailOutbox.deleteMany({ where: { to: { contains: tag } } });
  // Portal-created sellers have an onboarding record, which blocks deleting the seller.
  const onboarding = { sellerProfile: { userId: { in: created.users } } };
  await prisma.onboardingEvent.deleteMany({ where: { onboarding } });
  await prisma.sellerOnboarding.deleteMany({ where: onboarding });
  await prisma.user.deleteMany({ where: { id: { in: created.users }, role: 'SELLER' } });
  await prisma.lead.deleteMany({ where: { id: { in: created.leads } } });
  await prisma.lead.deleteMany({ where: { customerName: { contains: tag } } });
  await prisma.appRole.deleteMany({ where: { id: { in: created.roles } } });
  await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  await prisma.department.deleteMany({ where: { id: { in: created.departments } } });
  invalidateAccessCache();
  await prisma.$disconnect();
});

// [method, path, who, expected status]. 404 on a fake id means the permission check passed.
const MATRIX = [
  // Leads
  ['GET', '/leads', 'anon', 401],
  ['GET', '/leads', 'admin', 200],
  ['GET', '/leads', 'manager', 200],
  ['GET', '/leads', 'employee', 200],
  ['GET', '/leads', 'seller', 403],
  ['DELETE', '/leads/nope', 'manager', 403],
  ['DELETE', '/leads/nope', 'employee', 403],
  ['DELETE', '/leads/nope', 'admin', 404],
   ['POST', '/leads/bulk', 'anon', 401],
  ['POST', '/leads/bulk', 'seller', 403],
  // Admin is left out: an allowed call would use up a real website lead.
  ['POST', '/leads/website-fetch', 'anon', 401],
  ['POST', '/leads/website-fetch', 'manager', 403],
  ['POST', '/leads/website-fetch', 'employee', 403],
  ['POST', '/leads/website-fetch', 'seller', 403],
  ['GET', '/leads/summary', 'anon', 401],
  ['GET', '/leads/summary', 'admin', 200],
  ['GET', '/leads/summary', 'manager', 200],
  ['GET', '/leads/summary', 'employee', 200],
  ['GET', '/leads/summary', 'seller', 403],
  ['GET', '/leads/assignees', 'anon', 401],
  ['GET', '/leads/assignees', 'admin', 200],
  ['GET', '/leads/assignees', 'manager', 200],
  ['GET', '/leads/assignees', 'employee', 403],
  ['GET', '/leads/assignees', 'seller', 403],
  // 400 = allowed, but the empty body is rejected
  ['POST', '/leads/assign', 'anon', 401],
  ['POST', '/leads/assign', 'admin', 400],
  ['POST', '/leads/assign', 'manager', 400],
  ['POST', '/leads/assign', 'employee', 403],
  ['POST', '/leads/assign', 'seller', 403],
  ['GET', '/leads/nope/follow-ups', 'anon', 401],
  ['GET', '/leads/nope/follow-ups', 'admin', 404],
  ['GET', '/leads/nope/follow-ups', 'manager', 404],
  ['GET', '/leads/nope/follow-ups', 'employee', 404],
  ['GET', '/leads/nope/follow-ups', 'seller', 403],
  ['POST', '/leads/nope/follow-ups', 'anon', 401],
  ['POST', '/leads/nope/follow-ups', 'admin', 400],
  ['POST', '/leads/nope/follow-ups', 'manager', 400],
  ['POST', '/leads/nope/follow-ups', 'employee', 400],
  ['POST', '/leads/nope/follow-ups', 'seller', 403],

  // Sellers (had no auth at all before)
  ['GET', '/sellers', 'anon', 401],
  ['POST', '/sellers', 'anon', 401],
  ['POST', '/seller-portal/create', 'anon', 401],
  ['DELETE', '/sellers/nope', 'anon', 401],
  ['GET', '/sellers', 'admin', 200],
  ['GET', '/sellers', 'manager', 200],
  ['GET', '/sellers', 'employee', 200],
  ['GET', '/sellers', 'seller', 403],
  ['POST', '/sellers', 'manager', 400], // managers create sellers; the empty body is rejected
  ['POST', '/sellers', 'employee', 403],
  ['POST', '/seller-portal/create', 'manager', 400],
  ['POST', '/seller-portal/create', 'employee', 403],
  ['POST', '/seller-portal/create', 'seller', 403],
  ['POST', '/seller-portal/create', 'admin', 400],
  ['PATCH', '/sellers/nope/status', 'manager', 403],
  ['DELETE', '/sellers/nope', 'manager', 403],

  // Seller documents: staff see progress, only Admin opens files (ID proofs), only sellers upload
  ['GET', '/sellers/nope/documents', 'anon', 401],
  ['GET', '/sellers/nope/documents', 'admin', 404],
  ['GET', '/sellers/nope/documents', 'manager', 404],
  ['GET', '/sellers/nope/documents', 'employee', 404],
  ['GET', '/sellers/nope/documents', 'seller', 403],
  ['GET', '/sellers/nope/documents/PAN_CARD/link', 'anon', 401],
  ['GET', '/sellers/nope/documents/PAN_CARD/link', 'admin', 404],
  ['GET', '/sellers/nope/documents/PAN_CARD/link', 'manager', 403],
  ['GET', '/sellers/nope/documents/PAN_CARD/link', 'employee', 403],
  ['GET', '/sellers/nope/documents/PAN_CARD/link', 'seller', 403],
  ['GET', '/sellers/nope/documents/bank-account', 'anon', 401],
  ['GET', '/sellers/nope/documents/bank-account', 'admin', 404],
  ['GET', '/sellers/nope/documents/bank-account', 'manager', 403],
  ['GET', '/sellers/nope/documents/bank-account', 'employee', 403],
  ['GET', '/sellers/nope/documents/bank-account', 'seller', 403],
  // Product files and image links: only sellers send them. 409 = allowed, but listing was not bought
  ['GET', '/seller-portal/products', 'anon', 401],
  ['GET', '/seller-portal/products', 'admin', 403],
  ['GET', '/seller-portal/products', 'manager', 403],
  ['GET', '/seller-portal/products', 'employee', 403],
  ['GET', '/seller-portal/products', 'seller', 200],
  ['POST', '/seller-portal/products/link', 'anon', 401],
  ['POST', '/seller-portal/products/link', 'admin', 403],
  ['POST', '/seller-portal/products/link', 'manager', 403],
  ['POST', '/seller-portal/products/link', 'employee', 403],
  ['POST', '/seller-portal/products/link', 'seller', 400],
  ['POST', '/seller-portal/products/file', 'anon', 401],
  ['POST', '/seller-portal/products/file', 'admin', 403],
  ['POST', '/seller-portal/products/file', 'manager', 403],
  ['POST', '/seller-portal/products/file', 'employee', 403],
  ['POST', '/seller-portal/products/file', 'seller', 409],
  ['GET', '/seller-portal/products/nope/link', 'anon', 401],
  ['GET', '/seller-portal/products/nope/link', 'admin', 403],
  ['GET', '/seller-portal/products/nope/link', 'manager', 403],
  ['GET', '/seller-portal/products/nope/link', 'employee', 403],
  ['GET', '/seller-portal/products/nope/link', 'seller', 404],
  ['DELETE', '/seller-portal/products/nope', 'anon', 401],
  ['DELETE', '/seller-portal/products/nope', 'admin', 403],
  ['DELETE', '/seller-portal/products/nope', 'manager', 403],
  ['DELETE', '/seller-portal/products/nope', 'employee', 403],
  ['DELETE', '/seller-portal/products/nope', 'seller', 404],
  ['GET', '/tasks/nope/products/nope/link', 'anon', 401],
  ['GET', '/tasks/nope/products/nope/link', 'admin', 404],
  ['GET', '/tasks/nope/products/nope/link', 'manager', 404],
  ['GET', '/tasks/nope/products/nope/link', 'employee', 404],
  ['GET', '/tasks/nope/products/nope/link', 'seller', 403],
  // Sellers follow the work on their own services
  ['GET', '/seller-portal/tasks', 'anon', 401],
  ['GET', '/seller-portal/tasks', 'admin', 403],
  ['GET', '/seller-portal/tasks', 'manager', 403],
  ['GET', '/seller-portal/tasks', 'employee', 403],
  ['GET', '/seller-portal/tasks', 'seller', 200],
  ['GET', '/seller-portal/tasks/nope', 'anon', 401],
  ['GET', '/seller-portal/tasks/nope', 'admin', 403],
  ['GET', '/seller-portal/tasks/nope', 'manager', 403],
  ['GET', '/seller-portal/tasks/nope', 'employee', 403],
  ['GET', '/seller-portal/tasks/nope', 'seller', 404],
  // From a task: only its current assignee, so 404 even for Admin
  ['GET', '/tasks/nope/documents/PAN_CARD/link', 'anon', 401],
  ['GET', '/tasks/nope/documents/PAN_CARD/link', 'admin', 404],
  ['GET', '/tasks/nope/documents/PAN_CARD/link', 'manager', 404],
  ['GET', '/tasks/nope/documents/PAN_CARD/link', 'employee', 404],
  ['GET', '/tasks/nope/documents/PAN_CARD/link', 'seller', 403],
  ['GET', '/tasks/nope/bank-account', 'anon', 401],
  ['GET', '/tasks/nope/bank-account', 'admin', 404],
  ['GET', '/tasks/nope/bank-account', 'manager', 404],
  ['GET', '/tasks/nope/bank-account', 'employee', 404],
  ['GET', '/tasks/nope/bank-account', 'seller', 403],
  ['GET', '/seller-portal/documents', 'anon', 401],
  ['GET', '/seller-portal/documents', 'admin', 403],
  ['GET', '/seller-portal/documents', 'manager', 403],
  ['GET', '/seller-portal/documents', 'employee', 403],
  ['GET', '/seller-portal/documents', 'seller', 200],
  // 409 = allowed, but this seller did not buy a service that needs documents
  ['POST', '/seller-portal/documents/PAN_CARD', 'anon', 401],
  ['POST', '/seller-portal/documents/PAN_CARD', 'admin', 403],
  ['POST', '/seller-portal/documents/PAN_CARD', 'manager', 403],
  ['POST', '/seller-portal/documents/PAN_CARD', 'employee', 403],
  ['POST', '/seller-portal/documents/PAN_CARD', 'seller', 409],
  ['PUT', '/seller-portal/documents/bank-account', 'anon', 401],
  ['PUT', '/seller-portal/documents/bank-account', 'admin', 403],
  ['PUT', '/seller-portal/documents/bank-account', 'manager', 403],
  ['PUT', '/seller-portal/documents/bank-account', 'employee', 403],
  ['PUT', '/seller-portal/documents/bank-account', 'seller', 400],

  // Notifications: every user has their own, whatever their role
  ['GET', '/notifications', 'anon', 401],
  ['GET', '/notifications', 'admin', 200],
  ['GET', '/notifications', 'manager', 200],
  ['GET', '/notifications', 'employee', 200],
  ['GET', '/notifications', 'seller', 200],
  ['GET', '/notifications/latest', 'anon', 401],
  ['GET', '/notifications/latest', 'admin', 200],
  ['GET', '/notifications/latest', 'manager', 200],
  ['GET', '/notifications/latest', 'employee', 200],
  ['GET', '/notifications/latest', 'seller', 200],
  ['POST', '/notifications/read-all', 'anon', 401],
  ['POST', '/notifications/read-all', 'admin', 204],
  ['POST', '/notifications/read-all', 'manager', 204],
  ['POST', '/notifications/read-all', 'employee', 204],
  ['POST', '/notifications/read-all', 'seller', 204],
  ['POST', '/notifications/nope/read', 'anon', 401],
  ['POST', '/notifications/nope/read', 'admin', 404],
  ['POST', '/notifications/nope/read', 'manager', 404],
  ['POST', '/notifications/nope/read', 'employee', 404],
  ['POST', '/notifications/nope/read', 'seller', 404],

  // Teams
  ['GET', '/teams/employees', 'anon', 401],
  ['GET', '/teams/employees', 'admin', 200],
  ['GET', '/teams/employees', 'manager', 200],
  ['GET', '/teams/employees', 'employee', 403],
  ['GET', '/teams/employees', 'seller', 403],
  ['POST', '/teams/employees', 'manager', 403],
  ['PATCH', '/teams/employees/nope', 'manager', 403],
  ['GET', '/teams/departments', 'manager', 200],
  ['GET', '/teams/departments', 'employee', 403],
  ['POST', '/teams/departments', 'manager', 403],
  ['DELETE', '/teams/departments/nope', 'manager', 403],
  ['GET', '/teams/department-options', 'anon', 401],
  ['GET', '/teams/department-options', 'employee', 200],
  ['GET', '/teams/department-options', 'manager', 200],
  ['GET', '/teams/department-options', 'seller', 403],

  // Master data: everyone on staff reads, only Admin writes by default
  ['GET', '/master-data/services', 'anon', 401],
  ['GET', '/master-data/services', 'admin', 200],
  ['GET', '/master-data/services', 'manager', 403],
  ['GET', '/master-data/states', 'manager', 200],
  ['GET', '/master-data/states', 'employee', 200],
  ['GET', '/master-data/categories', 'employee', 403],
  ['GET', '/master-data/services', 'seller', 403],
  ['POST', '/master-data/services', 'manager', 403],
  ['POST', '/master-data/states', 'employee', 403],
  ['PATCH', '/master-data/categories/nope', 'employee', 403],
  ['DELETE', '/master-data/states/nope', 'manager', 403],
  ['GET', '/master-data/segments', 'anon', 401],
  ['GET', '/master-data/segments', 'admin', 200],
  ['GET', '/master-data/segments', 'employee', 403],
  ['GET', '/master-data/segments', 'seller', 403],
  ['POST', '/master-data/segments', 'admin', 400],
  ['POST', '/master-data/segments', 'manager', 403],
  ['PATCH', '/master-data/segments/nope', 'employee', 403],
  ['PATCH', '/master-data/segments/nope/status', 'manager', 403],
  ['PUT', '/master-data/services/nope/marketplaces', 'admin', 400],
  ['PUT', '/master-data/services/nope/marketplaces', 'manager', 403],
  ['PUT', '/master-data/services/nope/marketplaces', 'seller', 403],
  ['POST', '/master-data/services/nope/plans', 'admin', 400],
  ['POST', '/master-data/services/nope/plans', 'manager', 403],
  ['PATCH', '/master-data/plans/nope', 'admin', 400],
  ['PATCH', '/master-data/plans/nope', 'employee', 403],
  ['PATCH', '/master-data/plans/nope/status', 'manager', 403],
  ['DELETE', '/master-data/services/nope', 'anon', 401],
  ['DELETE', '/master-data/services/nope', 'admin', 404],
  ['DELETE', '/master-data/services/nope', 'manager', 403],
  ['DELETE', '/master-data/services/nope', 'employee', 403],
  ['DELETE', '/master-data/services/nope', 'seller', 403],
  ['DELETE', '/master-data/service-groups/nope', 'anon', 401],
  ['DELETE', '/master-data/service-groups/nope', 'admin', 404],
  ['DELETE', '/master-data/service-groups/nope', 'manager', 403],
  ['DELETE', '/master-data/service-groups/nope', 'employee', 403],
  ['DELETE', '/master-data/service-groups/nope', 'seller', 403],
  ['DELETE', '/master-data/marketplaces/nope', 'anon', 401],
  ['DELETE', '/master-data/marketplaces/nope', 'admin', 404],
  ['DELETE', '/master-data/marketplaces/nope', 'manager', 403],
  ['DELETE', '/master-data/marketplaces/nope', 'employee', 403],
  ['DELETE', '/master-data/marketplaces/nope', 'seller', 403],
  ['DELETE', '/master-data/segments/nope', 'anon', 401],
  ['DELETE', '/master-data/segments/nope', 'admin', 404],
  ['DELETE', '/master-data/segments/nope', 'manager', 403],
  ['DELETE', '/master-data/segments/nope', 'employee', 403],
  ['DELETE', '/master-data/segments/nope', 'seller', 403],
  ['DELETE', '/master-data/task-templates/services/nope', 'anon', 401],
  ['DELETE', '/master-data/task-templates/services/nope', 'admin', 404],
  ['DELETE', '/master-data/task-templates/services/nope', 'manager', 403],
  ['DELETE', '/master-data/task-templates/services/nope', 'employee', 403],
  ['DELETE', '/master-data/task-templates/services/nope', 'seller', 403],
  ['DELETE', '/master-data/task-templates/tasks/nope', 'anon', 401],
  ['DELETE', '/master-data/task-templates/tasks/nope', 'admin', 404],
  ['DELETE', '/master-data/task-templates/tasks/nope', 'manager', 403],
  ['DELETE', '/master-data/task-templates/tasks/nope', 'employee', 403],
  ['DELETE', '/master-data/task-templates/tasks/nope', 'seller', 403],

  // Uploads (had no auth at all before)
  ['POST', '/uploads/profile-photo', 'anon', 401],
  ['POST', '/uploads/profile-photo', 'employee', 403],
  ['POST', '/uploads/profile-photo', 'seller', 403],
  ['POST', '/uploads/address-proof', 'manager', 403],
  ['POST', '/uploads/category-csv', 'manager', 403],

  // Seller onboarding uploads require the separate onboarding session cookie.
  ['POST', '/seller-portal/onboarding/uploads/business-logo', 'anon', 401],
  ['POST', '/seller-portal/onboarding/uploads/business-logo', 'admin', 401],
  ['POST', '/seller-portal/onboarding/uploads/business-logo', 'manager', 401],
  ['POST', '/seller-portal/onboarding/uploads/business-logo', 'employee', 401],
  ['POST', '/seller-portal/onboarding/uploads/business-logo', 'seller', 401],
  ['GET', '/seller-portal/onboarding/states', 'anon', 401],
  ['GET', '/seller-portal/onboarding/states', 'admin', 401],
  ['GET', '/seller-portal/onboarding/states', 'manager', 401],
  ['GET', '/seller-portal/onboarding/states', 'employee', 401],
  ['GET', '/seller-portal/onboarding/states', 'seller', 401],

  // Access control stays Admin-only
  ['GET', '/roles', 'manager', 403],
  ['GET', '/roles', 'employee', 403],
  ['GET', '/roles', 'seller', 403],
  ['GET', '/permissions', 'manager', 403],
  ['GET', '/access/users', 'employee', 403],
  ['GET', '/admin/users', 'manager', 403],
];

describe('role × endpoint matrix', () => {
  it.each(MATRIX)('%s %s as %s → %i', async (method, path, who, status) => {
    const res = await send(who, method, path, method === 'GET' ? undefined : {});
    expect(res.status).toBe(status);
  });
});

describe('seller portal account creation', () => {
  const createInput = (leadId, managerId, email) => ({
    sellerName: `Seller ${tag}`,
    email,
    mobileNumber: '9876543210',
    leadId,
    managerId,
  });

  const captureCreatedSeller = async (res) => {
    const profile = await prisma.sellerProfile.findUnique({
      where: { id: res.body.data.sellerProfileId },
      select: { userId: true },
    });
    created.users.push(profile.userId);
  };

  const accessFor = (user, scope = 'DEPARTMENT') => ({
    user: {
      id: user.id,
      role: user.role,
      departmentId: user.employee?.departmentId ?? null,
      employeeId: user.employee?.id ?? null,
    },
    scope,
  });

  it('allows the Sales Manager permission through the portal route', async () => {
    const res = await send('portalManager', 'POST', '/seller-portal/create', {});
    expect(res.status).toBe(400);
  });

  it('creates a seller assigned to the Sales Manager who initiated it', async () => {
    const input = createInput(
      fx.portalLead.id,
      u.portalManager.employee.id,
      `portal.${tag}@seller.local`,
    );
    const result = await createSeller(input, accessFor(u.portalManager));
    await captureCreatedSeller({ body: { data: result } });
    const profile = await prisma.sellerProfile.findUnique({
      where: { id: result.sellerProfileId },
    });
    expect(profile.managerId).toBe(u.portalManager.employee.id);
    expect(profile.contactEmail).toBe(input.email);
  });

  it('rejects a manager from another department even with sellers.create', async () => {
    await expect(
      createSeller(
        createInput(
          fx.techLead.id,
          u.portalManager.employee.id,
          `tech-portal.${tag}@seller.local`,
        ),
        accessFor(u.techPortalManager),
      ),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('rejects leads that are not Won', async () => {
    await expect(
      createSeller(
        createInput(
          fx.mgrLead.id,
          u.portalManager.employee.id,
          `not-won.${tag}@seller.local`,
        ),
        accessFor(u.portalManager),
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('lets Admin assign an active Sales Manager', async () => {
    const result = await createSeller(
      createInput(
        fx.adminPortalLead.id,
        u.portalManager.employee.id,
        `admin-portal.${tag}@seller.local`,
      ),
      accessFor(u.admin, 'ALL'),
    );
    await captureCreatedSeller({ body: { data: result } });
  });
});

describe('login returns access for the sidebar', () => {
  it.each(['admin', 'manager', 'employee', 'seller'])('%s gets the same access from login and /auth/me', async (who) => {
    const login = await request(app)
      .post(`${api}/auth/login`)
      .send({ email: u[who].email, password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    const me = await send(who, 'GET', '/auth/me');
    expect(login.body.access).toEqual(me.body.access);
  });

  it('carries the role grants and scopes', async () => {
    const login = await request(app)
      .post(`${api}/auth/login`)
      .send({ email: u.manager.email, password: TEST_PASSWORD });
    const keys = Object.fromEntries(login.body.access.permissions.map((p) => [p.key, p.scope]));
    expect(keys['leads.view']).toBe('DEPARTMENT');
    expect(keys['leads.delete']).toBeUndefined();
    expect(login.body.access.isAdmin).toBe(false);
    expect(login.body.user).not.toHaveProperty('appRoleId');
  });

  it('returns the department, designation and photo from both login and /auth/me', async () => {
    const profilePhotoUrl = 'https://res.cloudinary.com/demo/photo.jpg';
    await prisma.employee.update({
      where: { id: u.employee.employee.id },
      data: { designation: 'Sales Executive', profilePhotoUrl },
    });
    const login = await request(app)
      .post(`${api}/auth/login`)
      .send({ email: u.employee.email, password: TEST_PASSWORD });
    const me = await send('employee', 'GET', '/auth/me');
    for (const { user } of [login.body, me.body]) {
      expect(user).toMatchObject({ designation: 'Sales Executive', profilePhotoUrl, department: { name: sales.name } });
    }
    // Admin has no employee record.
    expect((await send('admin', 'GET', '/auth/me')).body.user).toMatchObject({ designation: null, department: null, profilePhotoUrl: null });
  });

  it('returns the brand logo of a seller from both login and /auth/me', async () => {
    const brandLogoUrl = 'https://res.cloudinary.com/demo/logo.png';
    await prisma.sellerProfile.update({ where: { userId: u.seller.id }, data: { businessLogoUrl: brandLogoUrl } });
    const login = await request(app)
      .post(`${api}/auth/login`)
      .send({ email: u.seller.email, password: TEST_PASSWORD });
    const me = await send('seller', 'GET', '/auth/me');
    for (const { user } of [login.body, me.body]) {
      expect(user).toMatchObject({ brandLogoUrl, profilePhotoUrl: null });
      expect(user).not.toHaveProperty('sellerProfile');
    }
  });

  it('includes the staff department after restoring an authenticated session', async () => {
    const me = await send('portalManager', 'GET', '/auth/me');
    expect(me.body.user.department.name).toBe(sales.name);
  });
});

describe('lead scope', () => {
  const list = (who) => send(who, 'GET', `/leads?search=${tag}&limit=50`);
  const mine = [() => fx.empLead.id, () => fx.mgrLead.id, () => fx.techLead.id];

  it('admin sees every lead', async () => {
    const ids = idsOf(await list('admin'), 'items');
    for (const id of mine) expect(ids).toContain(id());
  });

  it('manager sees only their department', async () => {
    const ids = idsOf(await list('manager'), 'items');
    expect(ids).toEqual(expect.arrayContaining([fx.empLead.id, fx.mgrLead.id]));
    expect(ids).not.toContain(fx.techLead.id);
  });

  it('employee sees only leads assigned to them, not ones they created', async () => {
    const res = await list('employee');
    expect(idsOf(res, 'items')).toEqual([fx.empLead.id]);
    expect(res.body.total).toBe(1);
  });

  it('only Admin (ALL scope) sees unassigned leads', async () => {
    expect(idsOf(await list('admin'), 'items')).toContain(fx.unassignedLead.id);
    expect(idsOf(await list('manager'), 'items')).not.toContain(fx.unassignedLead.id);
    expect((await send('manager', 'GET', `/leads/${fx.unassignedLead.id}`)).status).toBe(404);
  });

  it('returns 404 for a lead outside the scope', async () => {
    expect((await send('employee', 'GET', `/leads/${fx.mgrLead.id}`)).status).toBe(404);
    expect((await send('employee', 'GET', `/leads/${fx.empCreatedLead.id}`)).status).toBe(404);
    expect((await send('employee', 'PATCH', `/leads/${fx.mgrLead.id}`, { details: 'x' })).status).toBe(404);
    expect((await send('manager', 'GET', `/leads/${fx.techLead.id}`)).status).toBe(404);
    expect((await send('techEmployee', 'GET', `/leads/${fx.empLead.id}`)).status).toBe(404);
  });

  it('lets the owner read and edit their own lead', async () => {
    expect((await send('employee', 'GET', `/leads/${fx.empLead.id}`)).status).toBe(200);
    const res = await send('employee', 'PATCH', `/leads/${fx.empLead.id}`, { details: 'called back' });
    expect(res.status).toBe(200);
    expect(res.body.data.details).toBe('called back');
  });

  it('assigns a lead a non-admin adds to them, and leaves Admin-added leads unassigned', async () => {
    const body = (n) => ({
      customerName: `New${n} ${tag}`,
      phone: `98${String(Date.now()).slice(-8)}`,
      email: `new${n}.${tag}@lead.local`,
    });
    const own = await send('employee', 'POST', '/leads', body(1));
    expect(own.status).toBe(201);
    expect(own.body.data.createdById).toBe(u.employee.id);
    expect(own.body.data.assignedToId).toBe(u.employee.employee.id);
    // ...so it stays in their own list.
    expect((await send('employee', 'GET', `/leads/${own.body.data.id}`)).status).toBe(200);

    const byAdmin = await send('admin', 'POST', '/leads', body(2));
    expect(byAdmin.status).toBe(201);
    expect(byAdmin.body.data.assignedToId).toBeNull();
  });
});

describe('seller scope', () => {
  const list = (who) => send(who, 'GET', `/sellers?search=${tag}&limit=50`);

  it('admin sees every seller', async () => {
    const ids = idsOf(await list('admin'), 'sellers');
    expect(ids).toEqual(expect.arrayContaining([fx.salesSeller.id, fx.techSeller.id]));
  });

  it('manager sees sellers converted from their department', async () => {
    // The portal tests above also create sellers in Sales, so check membership, not the exact list.
    const ids = idsOf(await list('manager'), 'sellers');
    expect(ids).toContain(fx.salesSeller.id);
    expect(ids).not.toContain(fx.techSeller.id);
    expect((await send('manager', 'GET', `/sellers/${fx.techSeller.id}`)).status).toBe(404);
  });

  it('employee sees only sellers they manage', async () => {
    expect(idsOf(await list('employee'), 'sellers')).toEqual([fx.techSeller.id]);
    expect((await send('employee', 'GET', `/sellers/${fx.salesSeller.id}`)).status).toBe(404);
  });
});

describe('team scope and ID proofs', () => {
  it('manager sees only their department employees', async () => {
    const res = await send('manager', 'GET', `/teams/employees?search=${tag}&limit=50`);
    const ids = (res.body.data ?? []).map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining([u.manager.employee.id, u.employee.employee.id]));
    expect(ids).not.toContain(u.techEmployee.employee.id);
    expect((await send('manager', 'GET', `/teams/employees/${u.techEmployee.employee.id}`)).status).toBe(404);
  });

  it('never returns ID proof fields to non-admins', async () => {
    const asManager = await send('manager', 'GET', `/teams/employees/${u.employee.employee.id}`);
    expect(asManager.status).toBe(200);
    expect(asManager.body.data).not.toHaveProperty('addressProofType');
    expect(asManager.body.data).not.toHaveProperty('addressProofUrl');
    expect(asManager.body.data).not.toHaveProperty('hasAddressProof');

    const asAdmin = await send('admin', 'GET', `/teams/employees/${u.employee.employee.id}`);
    expect(asAdmin.body.data).toHaveProperty('hasAddressProof');
  });

  it('manager sees only their own department', async () => {
    const res = await send('manager', 'GET', `/teams/departments?search=${tag}`);
    expect(idsOf(res, 'departments')).toEqual([sales.id]);
    expect((await send('manager', 'GET', `/teams/departments/${tech.id}`)).status).toBe(404);
  });
});

describe('admin changes take effect on the API', () => {
  it('removing a permission from a role blocks the endpoint', async () => {
    expect((await send('employee', 'GET', '/leads')).status).toBe(200);

    const withoutLeads = Object.entries(DEFAULT_GRANTS.EMPLOYEE)
      .filter(([key]) => key !== 'leads.view')
      .map(([key, scope]) => ({ key, scope }));
    const res = await send('admin', 'PUT', `/roles/${roles.EMPLOYEE.id}/permissions`, { permissions: withoutLeads });
    expect(res.status).toBe(200);
    expect((await send('employee', 'GET', '/leads')).status).toBe(403);

    const restore = Object.entries(DEFAULT_GRANTS.EMPLOYEE).map(([key, scope]) => ({ key, scope }));
    await send('admin', 'PUT', `/roles/${roles.EMPLOYEE.id}/permissions`, { permissions: restore });
    expect((await send('employee', 'GET', '/leads')).status).toBe(200);
  });

  it('switching a module off for a department blocks it for that department only', async () => {
    const toggle = (enabled) =>
      send('admin', 'PUT', `/access/departments/${sales.id}/modules`, { modules: [{ module: 'leads', enabled }] });

    expect((await toggle(false)).status).toBe(200);
    expect((await send('manager', 'GET', '/leads')).status).toBe(403);
    expect((await send('techEmployee', 'GET', '/leads')).status).toBe(200);

    await toggle(true);
    expect((await send('manager', 'GET', '/leads')).status).toBe(200);
  });
});
