// Regression: the employee invite link must open the "set password" page, like the seller one.
// It used to be built from the raw FRONTEND_URL, so a trailing slash gave "//accept-invitation",
// which the frontend router sends to /login.
import { afterAll, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

// Capture the email instead of sending it.
const sent = vi.hoisted(() => []);
vi.mock('../../../../services/email.service.js', () => ({
  default: async (mail) => {
    sent.push(mail);
  },
}));

const { default: app } = await import('../../../../app.js');
const { prisma } = await import('../../../../config/db.js');
const { env } = await import('../../../../config/env.js');
const { api, loginAs, makeUser } = await import('../../../../test/helpers.js');

const tag = `invite${Date.now()}`;
const email = `invited.${tag}@test.local`;
const track = [];

describe('employee invitation link', () => {
  afterAll(async () => {
    const invited = await prisma.user.findMany({ where: { email }, select: { id: true } });
    const ids = [...track, ...invited.map((u) => u.id)];
    await prisma.emailVerificationToken.deleteMany({ where: { userId: { in: ids } } });
    await prisma.employee.deleteMany({ where: { userId: { in: ids } } });
    await prisma.department.deleteMany({ where: { name: `Dept ${tag}` } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  });

  it('points at /accept-invitation on the frontend and the token verifies', async () => {
    const admin = await makeUser({ name: 'Admin', role: 'ADMIN', tag, track });
    const agent = await loginAs(admin);
    const dept = await prisma.department.create({ data: { name: `Dept ${tag}` } });

    const res = await agent.post(`${api}/teams/employees`).send({
      fullName: 'Invited Person',
      employeeId: `INV${Date.now()}`,
      email,
      mobileNumber: '9876543210',
      designation: 'Employee',
      departmentId: dept.id,
    });
    expect(res.status).toBe(201);

    const mail = sent.find((m) => m.email === email);
    expect(mail).toBeDefined();
    const link = new URL(mail.invitationUrl);
    expect(link.origin).toBe(env.clientUrl);
    expect(link.pathname).toBe('/accept-invitation');

    const verify = await request(app)
      .get(`${api}/auth/verify-invitation`)
      .query({ token: link.searchParams.get('token') });
    expect(verify.status).toBe(200);
    expect(verify.body.user.email).toBe(email);
  });
});
