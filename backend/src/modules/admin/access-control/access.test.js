import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../../../app.js';
import { prisma } from '../../../config/db.js';
import { invalidateAccessCache, requirePermission } from '../../../core/permissions.js';
import { scopeFor } from '../../../core/scope.js';

const tag = `t${Date.now()}`;
const password = 'Test@12345';
const api = '/api/v1';

const created = { users: [], departments: [], roles: [], permissions: [] };
let admin, bdeUser, devUser, sales, tech;
let adminAgent, bdeAgent;
let customKey, customPermissionId, bdeRoleId;

const makeUser = async (name, role, departmentId) => {
  const user = await prisma.user.create({
    data: {
      name,
      email: `${name.toLowerCase()}.${tag}@test.local`,
      passwordHash: await bcrypt.hash(password, 4),
      role,
      accountStatus: 'ACTIVE',
      emailVerifiedAt: new Date(),
      ...(departmentId && { employee: { create: { departmentId } } }),
    },
    include: { employee: true },
  });
  created.users.push(user.id);
  return user;
};

const loginAs = async (user) => {
  const agent = request.agent(app);
  const res = await agent.post(`${api}/auth/login`).send({ email: user.email, password });
  expect(res.status).toBe(200);
  return agent;
};

const accessOf = async (agent) => (await agent.get(`${api}/auth/me`)).body.access;
const keysOf = (access) => Object.fromEntries(access.permissions.map((p) => [p.key, p.scope]));

beforeAll(async () => {
  sales = await prisma.department.create({ data: { name: `Sales ${tag}` } });
  tech = await prisma.department.create({ data: { name: `Tech ${tag}` } });
  created.departments.push(sales.id, tech.id);

  admin = await makeUser('Admin', 'ADMIN');
  bdeUser = await makeUser('Bde', 'EMPLOYEE', sales.id);
  devUser = await makeUser('Dev', 'EMPLOYEE', tech.id);

  adminAgent = await loginAs(admin);
  bdeAgent = await loginAs(bdeUser);
});

afterAll(async () => {
  await prisma.user.updateMany({ where: { id: { in: created.users } }, data: { appRoleId: null } });
  await prisma.auditLog.deleteMany({ where: { actorId: admin?.id } });
  await prisma.appRole.deleteMany({ where: { id: { in: created.roles } } });
  await prisma.permission.deleteMany({ where: { id: { in: created.permissions } } });
  await prisma.user.deleteMany({ where: { id: { in: created.users } } });
  await prisma.department.deleteMany({ where: { id: { in: created.departments } } });
  invalidateAccessCache();
  await prisma.$disconnect();
});

describe('route protection', () => {
  it('rejects anonymous requests with 401', async () => {
    expect((await request(app).get(`${api}/roles`)).status).toBe(401);
    expect((await request(app).get(`${api}/permissions`)).status).toBe(401);
    expect((await request(app).get(`${api}/access/departments/x/modules`)).status).toBe(401);
  });

  it('rejects non-admins with 403', async () => {
    expect((await bdeAgent.get(`${api}/roles`)).status).toBe(403);
    expect((await bdeAgent.post(`${api}/roles`).send({})).status).toBe(403);
    expect((await bdeAgent.post(`${api}/permissions`).send({})).status).toBe(403);
    expect((await bdeAgent.put(`${api}/access/users/${bdeUser.id}/role`).send({})).status).toBe(403);
  });

  it('keeps /auth/me working and adds access for existing users', async () => {
    const res = await bdeAgent.get(`${api}/auth/me`);
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(bdeUser.email);
    expect(res.body.access.role.name).toBe('Employee');
    expect(keysOf(res.body.access)['tasks.view']).toBe('OWN');
  });

  it('gives admin every permission', async () => {
    const access = await accessOf(adminAgent);
    expect(access.isAdmin).toBe(true);
    expect(keysOf(access)['billing.edit']).toBe('ALL');
  });
});

describe('permissions', () => {
  it('lets admin create a permission', async () => {
    const res = await adminAgent
      .post(`${api}/permissions`)
      .send({ module: `rpt-${tag}`, action: 'view', label: 'View reports' });
    expect(res.status).toBe(201);
    expect(res.body.permission).toMatchObject({ key: `rpt-${tag}.view`, isSystem: false });
    customKey = res.body.permission.key;
    customPermissionId = res.body.permission.id;
    created.permissions.push(customPermissionId);
  });

  it('rejects duplicates and bad keys', async () => {
    const dup = await adminAgent
      .post(`${api}/permissions`)
      .send({ module: `rpt-${tag}`, action: 'view', label: 'Again' });
    expect(dup.status).toBe(409);

    const bad = await adminAgent
      .post(`${api}/permissions`)
      .send({ module: 'Bad Module!', action: 'view', label: 'Bad' });
    expect(bad.status).toBe(400);
  });

  it('lets admin edit the label but never the key', async () => {
    const res = await adminAgent
      .patch(`${api}/permissions/${customPermissionId}`)
      .send({ label: 'View sales reports', key: 'hacked.key' });
    expect(res.status).toBe(200);
    expect(res.body.permission).toMatchObject({ key: customKey, label: 'View sales reports' });
  });

  it('refuses to delete a system permission', async () => {
    const system = await prisma.permission.findUnique({ where: { key: 'leads.view' } });
    expect((await adminAgent.delete(`${api}/permissions/${system.id}`)).status).toBe(400);
  });
});

describe('roles', () => {
  it('lets admin create a role with permissions and writes an audit row', async () => {
    const res = await adminAgent.post(`${api}/roles`).send({
      name: `BDE ${tag}`,
      accountType: 'EMPLOYEE',
      permissions: [
        { key: 'tasks.view', scope: 'DEPARTMENT' },
        { key: customKey, scope: 'OWN' },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.role.permissions).toHaveLength(2);
    bdeRoleId = res.body.role.id;
    created.roles.push(bdeRoleId);

    const audit = await prisma.auditLog.findFirst({
      where: { entityId: bdeRoleId, action: 'ROLE_CREATED' },
    });
    expect(audit?.actorId).toBe(admin.id);
  });

  it('rejects unknown permissions, duplicate names and the ADMIN account type', async () => {
    const unknown = await adminAgent.post(`${api}/roles`).send({
      name: `X ${tag}`,
      accountType: 'EMPLOYEE',
      permissions: [{ key: 'nope.nothing', scope: 'OWN' }],
    });
    expect(unknown.status).toBe(400);

    const dup = await adminAgent
      .post(`${api}/roles`)
      .send({ name: `bde ${tag}`, accountType: 'EMPLOYEE' });
    expect(dup.status).toBe(409);

    const adminType = await adminAgent
      .post(`${api}/roles`)
      .send({ name: `Y ${tag}`, accountType: 'ADMIN' });
    expect(adminType.status).toBe(400);
  });

  it('locks the Admin role and keeps system roles active', async () => {
    const adminRole = await prisma.appRole.findFirst({ where: { accountType: 'ADMIN', isSystem: true } });
    expect((await adminAgent.patch(`${api}/roles/${adminRole.id}`).send({ name: 'Boss' })).status).toBe(400);
    expect((await adminAgent.delete(`${api}/roles/${adminRole.id}`)).status).toBe(400);

    const employeeRole = await prisma.appRole.findFirst({
      where: { accountType: 'EMPLOYEE', isSystem: true },
    });
    expect(
      (await adminAgent.patch(`${api}/roles/${employeeRole.id}`).send({ status: 'INACTIVE' })).status,
    ).toBe(400);
    expect((await adminAgent.delete(`${api}/roles/${employeeRole.id}`)).status).toBe(400);
  });

  it('assigns the role and the user gets its permissions', async () => {
    const res = await adminAgent
      .put(`${api}/access/users/${bdeUser.id}/role`)
      .send({ appRoleId: bdeRoleId });
    expect(res.status).toBe(200);

    const access = await accessOf(bdeAgent);
    expect(access.role.name).toBe(`BDE ${tag}`);
    expect(keysOf(access)).toEqual({ 'tasks.view': 'DEPARTMENT', [customKey]: 'OWN' });
  });

  it('refuses a role made for another account type', async () => {
    const managerRole = await adminAgent
      .post(`${api}/roles`)
      .send({ name: `Sales Manager ${tag}`, accountType: 'MANAGER' });
    created.roles.push(managerRole.body.role.id);

    const res = await adminAgent
      .put(`${api}/access/users/${bdeUser.id}/role`)
      .send({ appRoleId: managerRole.body.role.id });
    expect(res.status).toBe(400);

    const toAdmin = await adminAgent
      .put(`${api}/access/users/${admin.id}/role`)
      .send({ appRoleId: bdeRoleId });
    expect(toAdmin.status).toBe(400);
  });

  it('replaces the permission grid', async () => {
    const res = await adminAgent
      .put(`${api}/roles/${bdeRoleId}/permissions`)
      .send({ permissions: [{ key: 'tasks.view', scope: 'DEPARTMENT' }, { key: 'leads.view', scope: 'OWN' }] });
    expect(res.status).toBe(200);
    expect(keysOf(await accessOf(bdeAgent))).toEqual({
      'tasks.view': 'DEPARTMENT',
      'leads.view': 'OWN',
    });
  });

  it('blocks deleting a role or permission that is in use', async () => {
    await adminAgent
      .put(`${api}/roles/${bdeRoleId}/permissions`)
      .send({ permissions: [{ key: 'tasks.view', scope: 'DEPARTMENT' }, { key: customKey, scope: 'OWN' }] });

    const role = await adminAgent.delete(`${api}/roles/${bdeRoleId}`);
    expect(role.status).toBe(409);
    expect(role.body.details.code).toBe('ROLE_IN_USE');

    const permission = await adminAgent.delete(`${api}/permissions/${customPermissionId}`);
    expect(permission.status).toBe(409);
  });
});

describe('department modules and scope', () => {
  it('hides a module switched off for the department', async () => {
    const off = await adminAgent
      .put(`${api}/access/departments/${sales.id}/modules`)
      .send({ modules: [{ module: 'tasks', enabled: false }] });
    expect(off.status).toBe(200);
    expect(off.body.modules.find((m) => m.module === 'tasks').enabled).toBe(false);

    expect(keysOf(await accessOf(bdeAgent))['tasks.view']).toBeUndefined();

    await adminAgent
      .put(`${api}/access/departments/${sales.id}/modules`)
      .send({ modules: [{ module: 'tasks', enabled: true }] });
    expect(keysOf(await accessOf(bdeAgent))['tasks.view']).toBe('DEPARTMENT');
  });

  it('rejects unknown modules', async () => {
    const res = await adminAgent
      .put(`${api}/access/departments/${sales.id}/modules`)
      .send({ modules: [{ module: 'nope', enabled: false }] });
    expect(res.status).toBe(400);
  });

  it('requirePermission sets the scope, and scopeFor keeps each department to itself', async () => {
    const run = async (user, key) => {
      const req = {
        user: {
          id: user.id,
          role: user.role,
          appRoleId: (await prisma.user.findUnique({ where: { id: user.id } })).appRoleId,
          employeeId: user.employee.id,
          departmentId: user.employee.departmentId,
        },
      };
      let status = 200;
      const res = { status: (s) => ((status = s), { json: () => {} }) };
      await requirePermission(key)(req, res, () => {});
      return { status, req };
    };

    const bde = await run(bdeUser, 'tasks.view');
    expect(bde.status).toBe(200);
    expect(scopeFor(bde.req.user, bde.req.scope, { departmentField: 'departmentId' })).toEqual({
      departmentId: sales.id,
    });

    const dev = await run(devUser, 'tasks.view');
    expect(scopeFor(dev.req.user, dev.req.scope, { ownerField: 'assigneeId' })).toEqual({
      assigneeId: devUser.employee.id,
    });

    expect((await run(devUser, 'billing.edit')).status).toBe(403);
  });

  it('lists users with their assigned role, never admins', async () => {
    const res = await adminAgent.get(`${api}/access/users`).query({ search: tag, limit: 50 });
    expect(res.status).toBe(200);
    const byId = Object.fromEntries(res.body.users.map((u) => [u.id, u]));
    expect(byId[admin.id]).toBeUndefined();
    expect(byId[bdeUser.id]).toMatchObject({ accountType: 'EMPLOYEE', appRole: { id: bdeRoleId } });
    expect(byId[devUser.id].department.id).toBe(tech.id);
    expect((await bdeAgent.get(`${api}/access/users`)).status).toBe(403);
  });

  it('shows why a user has each permission', async () => {
    const res = await adminAgent.get(`${api}/access/users/${bdeUser.id}/effective-permissions`);
    expect(res.status).toBe(200);
    expect(res.body.assignedRole.id).toBe(bdeRoleId);
    expect(res.body.department.id).toBe(sales.id);
  });
});

describe('deactivate and delete', () => {
  it('falls back to the system role when the assigned role is deactivated', async () => {
    const res = await adminAgent.patch(`${api}/roles/${bdeRoleId}`).send({ status: 'INACTIVE' });
    expect(res.status).toBe(200);
    expect((await accessOf(bdeAgent)).role.name).toBe('Employee');
  });

  it('deletes the role and permission once nothing uses them', async () => {
    await adminAgent.put(`${api}/access/users/${bdeUser.id}/role`).send({ appRoleId: null });

    expect((await adminAgent.delete(`${api}/roles/${bdeRoleId}`)).status).toBe(200);
    expect((await adminAgent.delete(`${api}/permissions/${customPermissionId}`)).status).toBe(200);
  });
});
