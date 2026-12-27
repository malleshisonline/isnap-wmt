// Integration test: the website is mocked, leads are saved in the local test DB.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../../config/env.js';
import { prisma } from '../../../config/db.js';
import { api, loginAs, makeUser } from '../../../test/helpers.js';

const tag = `w${Date.now()}`;
const original = { url: env.websiteApiUrl, key: env.websiteApiKey };
const users = [];
const fetchMock = vi.fn();
let admin;
let agent;

const emailOf = (name) => `${name}.${tag}@website.local`;
const websiteLead = (name, extra = {}) => ({
  id: name,
  customerName: `Web ${name}`,
  phone: '98765 43210',
  email: emailOf(name),
  businessName: '',
  businessType: '',
  source: 'website',
  referredBy: '',
  details: 'Please call me',
  createdAt: new Date().toISOString(),
  ...extra,
});
const websiteSends = (leads, hasMore = false) =>
  fetchMock.mockResolvedValue(Response.json({ success: true, count: leads.length, hasMore, leads }));
const sync = () => agent.post(`${api}/leads/website-fetch`);
const findLead = (name) => prisma.lead.findUnique({ where: { email: emailOf(name) } });

beforeAll(async () => {
  admin = await makeUser({ name: 'WebAdmin', role: 'ADMIN', tag, track: users });
  agent = await loginAs(admin);
});

beforeEach(() => {
  env.websiteApiUrl = 'http://website.test';
  env.websiteApiKey = 'test-key';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  env.websiteApiUrl = original.url;
  env.websiteApiKey = original.key;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

afterAll(async () => {
  await prisma.lead.deleteMany({ where: { createdById: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.$disconnect();
});

describe('POST /leads/website-fetch', () => {
  it('saves the received leads as new, unassigned website leads', async () => {
    websiteSends([websiteLead('one'), websiteLead('two', { phone: '+91-91234-56789' })], true);
    const res = await sync();

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ receivedCount: 2, savedCount: 2, skipped: [], hasMore: true });
    expect(await findLead('one')).toMatchObject({
      customerName: 'Web one',
      phone: '+919876543210',
      source: 'WEBSITE',
      status: 'NEW',
      details: 'Please call me',
      assignedToId: null,
      createdById: admin.id,
    });
    expect((await findLead('two')).phone).toBe('+919123456789');
  });

  it('saves the good leads and reports the bad ones', async () => {
    const existing = websiteLead('one');
    const badPhone = websiteLead('badphone', { phone: '123' });
    websiteSends([existing, badPhone, websiteLead('three'), websiteLead('three', { id: 'repeat' })]);
    const { body } = await sync();

    expect(body.data).toMatchObject({ receivedCount: 4, savedCount: 1 });
    expect(body.data.skipped.map((s) => s.lead.id).sort()).toEqual(['badphone', 'one', 'repeat']);
    expect(body.data.skipped.every((s) => s.reasons.length > 0)).toBe(true);
    expect(await findLead('three')).not.toBeNull();
    expect(await findLead('badphone')).toBeNull();
  });

  it('shortens text that is too long for WMT instead of skipping the lead', async () => {
    websiteSends([websiteLead('long', { details: 'x'.repeat(3000), businessType: 'y'.repeat(160) })]);
    expect((await sync()).body.data.savedCount).toBe(1);
    const lead = await findLead('long');
    expect(lead.details).toHaveLength(2000);
    expect(lead.businessType).toHaveLength(100);
  });

  it('succeeds when there is nothing new', async () => {
    websiteSends([]);
    const res = await sync();
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ receivedCount: 0, savedCount: 0, skipped: [], hasMore: false });
  });

  it('returns the leads to the user when the database fails, so they are not lost', async () => {
    const lead = websiteLead('dbdown');
    websiteSends([lead]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(prisma.lead, 'createMany').mockRejectedValue(new Error('db down'));
    const res = await sync();
    expect(res.status).toBe(500);
    expect(res.body.details.leads).toEqual([lead]);
  });
});
