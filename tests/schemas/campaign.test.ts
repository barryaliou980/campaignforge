import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
} from '@/domain/campaign';
import { SEO_TITLE_RANGE } from '@/domain/seo';

import { saveCampaignSchema, updateCampaignSchema } from '@/schemas/campaign';

const validDraft = {
  url: 'https://example.com/running-shoes',
  description: 'A shop fitting runners who overpronate.',
  targetAudience: 'Runners with flat arches who have been injured before.',
  seoTitle: 'Best Running Shoes for Flat Feet in 2026',
  seoDescription:
    'Compare cushioning, arch support and price across the running shoes that actually suit flat feet.',
};

const validEdit = {
  id: 'clx0000000000000000000000',
  description: validDraft.description,
  targetAudience: validDraft.targetAudience,
  seoTitle: validDraft.seoTitle,
  seoDescription: validDraft.seoDescription,
};

describe('saveCampaignSchema', () => {
  it('accepts a well-formed draft unchanged', () => {
    const result = saveCampaignSchema.safeParse(validDraft);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(validDraft);
  });

  it('normalises before storing', () => {
    const result = saveCampaignSchema.safeParse({
      ...validDraft,
      seoTitle: 'Best\nRunning Shoes',
      description: '  A   shop.  ',
    });

    expect(result.success && result.data.seoTitle).toBe('Best Running Shoes');
    expect(result.success && result.data.description).toBe('A shop.');
  });

  it('rejects a blank url', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, url: '   ' }).success).toBe(false);
  });

  it('rejects a title that is only whitespace', () => {
    const result = saveCampaignSchema.safeParse({ ...validDraft, seoTitle: '   ' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/title cannot be empty/i);
  });

  it('rejects an empty description', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, description: '' }).success).toBe(false);
  });

  it('rejects an empty target audience', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, targetAudience: '' }).success).toBe(
      false,
    );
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
    const tooLong = 'a'.repeat(CAMPAIGN_SEO_TITLE_MAX + 1);

    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: tooLong }).success).toBe(false);
  });

  it('rejects a meta description past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_SEO_DESCRIPTION_MAX + 1);

    expect(
      saveCampaignSchema.safeParse({ ...validDraft, seoDescription: tooLong }).success,
    ).toBe(false);
  });

  it('rejects a page description past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_DESCRIPTION_MAX + 1);

    expect(saveCampaignSchema.safeParse({ ...validDraft, description: tooLong }).success).toBe(
      false,
    );
  });
});

describe('updateCampaignSchema', () => {
  it('accepts a well-formed edit', () => {
    const result = updateCampaignSchema.safeParse(validEdit);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(validEdit);
  });

  it('requires an id', () => {
    expect(updateCampaignSchema.safeParse({ ...validEdit, id: '' }).success).toBe(false);
  });

  it('normalises the edited fields', () => {
    const result = updateCampaignSchema.safeParse({ ...validEdit, seoTitle: 'Best\nShoes' });

    expect(result.success && result.data.seoTitle).toBe('Best Shoes');
  });

  it('drops a url even when one is submitted, because it is not editable', () => {
    const result = updateCampaignSchema.safeParse({
      ...validEdit,
      url: 'https://attacker.example/',
    });

    expect(result.success).toBe(true);
    expect(result.success && 'url' in result.data).toBe(false);
  });
});
