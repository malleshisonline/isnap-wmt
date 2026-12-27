// fetch is mocked: a real call would use up a website lead.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../../../config/env.js';
import { fetchWebsiteLeads } from './website-leads.service.js';

const original = { url: env.websiteApiUrl, key: env.websiteApiKey };
const fetchMock = vi.fn();

beforeEach(() => {
  env.websiteApiUrl = 'http://website.test/';
  env.websiteApiKey = 'test-key';
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  env.websiteApiUrl = original.url;
  env.websiteApiKey = original.key;
  vi.unstubAllGlobals();
});

describe('fetchWebsiteLeads', () => {
  it('asks for up to 100 leads with the API key and returns the response unchanged', async () => {
    const body = { success: true, count: 1, hasMore: false, leads: [{ id: 'a1' }] };
    fetchMock.mockResolvedValue(Response.json(body));

    expect(await fetchWebsiteLeads()).toEqual(body);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://website.test/api/contacts?limit=100');
    expect(options.headers.Authorization).toBe('Bearer test-key');
  });

  it('turns a website 401 into 502, so the WMT user is not logged out', async () => {
    fetchMock.mockResolvedValue(Response.json({ message: 'Invalid API Key' }, { status: 401 }));
    await expect(fetchWebsiteLeads()).rejects.toMatchObject({ statusCode: 502 });
  });

  it('returns 502 when the website cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(fetchWebsiteLeads()).rejects.toMatchObject({ statusCode: 502 });
  });

  it('returns 502 when the response is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html></html>'));
    await expect(fetchWebsiteLeads()).rejects.toMatchObject({ statusCode: 502 });
  });

  it.each(['websiteApiUrl', 'websiteApiKey'])('returns 503 without calling the website when %s is missing', async (key) => {
    env[key] = undefined;
    await expect(fetchWebsiteLeads()).rejects.toMatchObject({ statusCode: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
