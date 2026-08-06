import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { UTM_VALUE_MAX } from '@/domain/utm';

import { createUtmLinkSchema, deleteUtmLinkSchema } from '@/schemas/utm';

const valid = {
  campaignId: 'clx123',
  baseUrl: 'shop.example.com/promo',
  utmSource: 'Newsletter Interne',
  utmMedium: 'Email',
  utmCampaign: 'Été 2026',
};

/** The field a failed parse blamed, so the form can point at the right input. */
function firstIssuePath(result: z.ZodSafeParseResult<unknown>): string | undefined {
  return result.success ? undefined : result.error.issues[0]?.path[0]?.toString();
}

describe('createUtmLinkSchema', () => {
  it('normalises every field on the happy path', () => {
    const result = createUtmLinkSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      campaignId: 'clx123',
      baseUrl: 'https://shop.example.com/promo',
      utmSource: 'newsletter-interne',
      utmMedium: 'email',
      utmCampaign: 'été-2026',
    });
  });

  it('blames baseUrl when the url cannot be parsed', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: 'not a url' });

    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames baseUrl when the scheme is not http or https', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: 'ftp://example.com' });

    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames baseUrl when it is empty', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: '  ' });

    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames utmSource when it slugifies to nothing', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmSource: '!!!' });

    expect(firstIssuePath(result)).toBe('utmSource');
  });

  it('blames utmMedium when it is blank', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmMedium: '   ' });

    expect(firstIssuePath(result)).toBe('utmMedium');
  });

  it('blames utmCampaign when it is blank', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmCampaign: '' });

    expect(firstIssuePath(result)).toBe('utmCampaign');
  });

  it('rejects a utm value longer than the limit once slugified', () => {
    const result = createUtmLinkSchema.safeParse({
      ...valid,
      utmSource: 'a'.repeat(UTM_VALUE_MAX + 1),
    });

    expect(firstIssuePath(result)).toBe('utmSource');
  });

  it('accepts a utm value exactly at the limit', () => {
    const result = createUtmLinkSchema.safeParse({
      ...valid,
      utmSource: 'a'.repeat(UTM_VALUE_MAX),
    });

    expect(result.success).toBe(true);
  });

  it('rejects a missing campaignId', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, campaignId: '' });

    expect(firstIssuePath(result)).toBe('campaignId');
  });

  it('rejects non-string input from a forged submission', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: null });

    expect(result.success).toBe(false);
  });
});

describe('deleteUtmLinkSchema', () => {
  it('accepts an id and a campaignId', () => {
    const result = deleteUtmLinkSchema.safeParse({ id: 'link1', campaignId: 'clx123' });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ id: 'link1', campaignId: 'clx123' });
  });

  it('rejects an empty id', () => {
    expect(deleteUtmLinkSchema.safeParse({ id: '', campaignId: 'clx123' }).success).toBe(false);
  });

  it('rejects a missing campaignId', () => {
    expect(deleteUtmLinkSchema.safeParse({ id: 'link1' }).success).toBe(false);
  });
});
