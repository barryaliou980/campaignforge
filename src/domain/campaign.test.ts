import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
  normalizeCampaignDraft,
  normalizeCampaignEdit,
} from './campaign';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from './seo';

const draft = {
  url: 'https://example.com/shoes',
  description: 'A shop for runners with flat arches.',
  targetAudience: 'Runners who overpronate and have been injured before.',
  seoTitle: 'Best Running Shoes for Flat Feet',
  seoDescription: 'Compare arch support and price across shoes that suit flat feet.',
};

describe('normalizeCampaignDraft', () => {
  it('trims every field', () => {
    const result = normalizeCampaignDraft({
      url: '  https://example.com/shoes  ',
      description: '  A shop.  ',
      targetAudience: '  Runners.  ',
      seoTitle: '  Best shoes  ',
      seoDescription: '  A guide.  ',
    });

    expect(result).toEqual({
      url: 'https://example.com/shoes',
      description: 'A shop.',
      targetAudience: 'Runners.',
      seoTitle: 'Best shoes',
      seoDescription: 'A guide.',
    });
  });

  it('collapses newlines in the single-line SERP fields', () => {
    const result = normalizeCampaignDraft({
      ...draft,
      seoTitle: 'Best\nrunning   shoes',
      seoDescription: 'A guide\n\nto picking a pair.',
    });

    expect(result.seoTitle).toBe('Best running shoes');
    expect(result.seoDescription).toBe('A guide to picking a pair.');
  });

  it('keeps paragraph breaks out of the prose fields but trims them', () => {
    const result = normalizeCampaignDraft({
      ...draft,
      description: '  We fit runners.   They overpronate.  ',
    });

    expect(result.description).toBe('We fit runners. They overpronate.');
  });

  it('leaves an already clean draft untouched', () => {
    expect(normalizeCampaignDraft(draft)).toEqual(draft);
  });

  it('does not invent content for empty fields', () => {
    expect(
      normalizeCampaignDraft({
        url: '  ',
        description: '',
        targetAudience: '   ',
        seoTitle: '',
        seoDescription: '  ',
      }),
    ).toEqual({
      url: '',
      description: '',
      targetAudience: '',
      seoTitle: '',
      seoDescription: '',
    });
  });
});

describe('normalizeCampaignEdit', () => {
  it('normalises the four editable fields and carries no url', () => {
    const result = normalizeCampaignEdit({
      description: '  A shop.  ',
      targetAudience: '  Runners.  ',
      seoTitle: 'Best\nshoes',
      seoDescription: '  A guide.  ',
    });

    expect(result).toEqual({
      description: 'A shop.',
      targetAudience: 'Runners.',
      seoTitle: 'Best shoes',
      seoDescription: 'A guide.',
    });
  });
});

describe('storage ceilings', () => {
  /**
   * The SERP budgets are advisory — the meters warn but never block — so a draft
   * the meter merely flags as "over-limit" must still fit in the database.
   */
  it('sits above the advisory SERP budget for the title', () => {
    expect(CAMPAIGN_SEO_TITLE_MAX).toBeGreaterThan(SEO_TITLE_RANGE.max);
  });

  it('sits above the advisory SERP budget for the meta description', () => {
    expect(CAMPAIGN_SEO_DESCRIPTION_MAX).toBeGreaterThan(SEO_DESCRIPTION_RANGE.max);
  });
});
