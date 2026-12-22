// Shared helpers for integration tests (Supertest + the local test DB).
import { expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../app.js';
import { prisma } from '../config/db.js';

export const api = '/api/v1';
export const TEST_PASSWORD = 'Test@12345';

/**
 * Creates an ACTIVE, verified user that can log in with TEST_PASSWORD.
 * Pass departmentId to also create its Employee record. Every id is pushed to `track`
 * so the test can delete it in afterAll.
 */
export const makeUser = async ({ name, role, tag, departmentId, appRoleId, track }) => {
  const user = await prisma.user.create({
    data: {
      name: `${name} ${tag}`,
      email: `${name.toLowerCase().replace(/\s+/g, '.')}.${tag}@test.local`,
      passwordHash: await bcrypt.hash(TEST_PASSWORD, 4),
      role,
      accountStatus: 'ACTIVE',
      emailVerifiedAt: new Date(),
      ...(appRoleId && { appRoleId }),
      ...(departmentId && { employee: { create: { departmentId } } }),
    },
    include: { employee: true },
  });
  track?.push(user.id);
  return user;
};

export const loginAs = async (user) => {
  const agent = request.agent(app);
  const res = await agent.post(`${api}/auth/login`).send({ email: user.email, password: TEST_PASSWORD });
  expect(res.status).toBe(200);
  return agent;
};
