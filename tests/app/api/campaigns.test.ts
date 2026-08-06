import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, MAX_CAMPAIGNS } from '@/app/api/campaigns/route';

// `vi.mock` is hoisted above the imports, so the mock function has to be created
// inside `vi.hoisted` — a plain `const` would still be in its temporal dead zone
// when the factory runs. Mocking the client keeps this suite database-free.
const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock('@/lib/db', () => ({
  db: { campaign: { findMany } },
}));

const row = {
  id: 'clx1',
  url: 'https://example.com/product',
  description: 'A standing desk for small flats.',
  targetAudience: 'Remote workers in cities',
  seoTitle: 'Standing desks for small flats',
  seoDescription: 'Compact standing desks that fit a studio.',
  createdAt: new Date('2026-08-05T14:22:10.000Z'),
  _count: { utmLinks: 3, adVariants: 2 },
};

describe('GET /api/campaigns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 with the public payload', async () => {
    findMany.mockResolvedValue([row]);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      campaigns: [
        {
          id: 'clx1',
          url: 'https://example.com/product',
          description: 'A standing desk for small flats.',
          targetAudience: 'Remote workers in cities',
          seoTitle: 'Standing desks for small flats',
          seoDescription: 'Compact standing desks that fit a studio.',
          createdAt: '2026-08-05T14:22:10.000Z',
          utmLinkCount: 3,
          adVariantCount: 2,
        },
      ],
    });
  });

  it('returns an empty list rather than 404 when there are no campaigns', async () => {
    findMany.mockResolvedValue([]);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ campaigns: [] });
  });

  it('bounds and orders the query', async () => {
    findMany.mockResolvedValue([]);

    await GET();

    expect(findMany).toHaveBeenCalledTimes(1);
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(MAX_CAMPAIGNS);
    expect(args.orderBy).toEqual({ createdAt: 'desc' });
  });

  it('selects only public fields', async () => {
    findMany.mockResolvedValue([]);

    await GET();

    // An allowlist, asserted: adding a column to the model must not leak it.
    const args = findMany.mock.calls[0][0];
    expect(Object.keys(args.select).sort()).toEqual([
      '_count',
      'createdAt',
      'description',
      'id',
      'seoDescription',
      'seoTitle',
      'targetAudience',
      'url',
    ]);
  });

  it('returns 500 with a plain message when the query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    findMany.mockRejectedValue(new Error('connection terminated unexpectedly'));

    const response = await GET();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Could not load campaigns.' });
  });

  it('never leaks the underlying error to the client', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    findMany.mockRejectedValue(new Error('relation "Campaign" does not exist'));

    const body = await (await GET()).text();

    expect(body).not.toContain('relation');
    expect(body).not.toContain('Campaign');
    expect(body).not.toContain('stack');
  });
});
