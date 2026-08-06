import { describe, expect, it } from 'vitest';

import { CAMPAIGN_DESCRIPTION_MAX, CAMPAIGN_TITLE_MAX } from '@/domain/campaign';
import { SEO_TITLE_RANGE } from '@/domain/seo';

import { saveCampaignSchema } from './campaign';

const validDraft = {
  keyword: 'running shoes',
  seoTitle: 'Best Running Shoes for Flat Feet in 2026',
  seoDescription:
    'Compare cushioning, arch support and price across the running shoes that actually suit flat feet.',
};

describe('saveCampaignSchema', () => {
  it('accepts a well-formed draft unchanged', () => {
    const result = saveCampaignSchema.safeParse(validDraft);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(validDraft);
  });

  it('normalises before storing', () => {
    const result = saveCampaignSchema.safeParse({
      keyword: '  running   shoes ',
      seoTitle: 'Best\nRunning Shoes',
      seoDescription: '  A guide.  ',
    });

    expect(result.success && result.data).toEqual({
      keyword: 'running shoes',
      seoTitle: 'Best Running Shoes',
      seoDescription: 'A guide.',
    });
  });

  it('rejects a title that is only whitespace', () => {
    const result = saveCampaignSchema.safeParse({ ...validDraft, seoTitle: '   ' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/title cannot be empty/i);
  });

  it('rejects an empty description', () => {
    const result = saveCampaignSchema.safeParse({ ...validDraft, seoDescription: '' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(
      /description cannot be empty/i,
    );
  });

  it('rejects a missing keyword', () => {
    const result = saveCampaignSchema.safeParse({ ...validDraft, keyword: ' ' });

    expect(result.success).toBe(false);
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: null }).success).toBe(false);
    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: 42 }).success).toBe(false);
  });

  /** The meters warn past the SERP budget; they must never block the save. */
  it('still accepts a title the meter flags as over the SERP budget', () => {
    const overBudget = 'a'.repeat(SEO_TITLE_RANGE.max + 20);

    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: overBudget }).success).toBe(
      true,
    );
  });

  it('rejects a title past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_TITLE_MAX + 1);

    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: tooLong }).success).toBe(false);
  });

  it('rejects a description past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_DESCRIPTION_MAX + 1);

    expect(
      saveCampaignSchema.safeParse({ ...validDraft, seoDescription: tooLong }).success,
    ).toBe(false);
  });
});
