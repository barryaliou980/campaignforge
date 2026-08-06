import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_TITLE_MAX,
  normalizeCampaignDraft,
} from './campaign';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from './seo';

describe('normalizeCampaignDraft', () => {
  it('trims every field', () => {
    expect(
      normalizeCampaignDraft({
        keyword: '  running shoes  ',
        seoTitle: '  Best running shoes  ',
        seoDescription: '  A guide.  ',
      }),
    ).toEqual({
      keyword: 'running shoes',
      seoTitle: 'Best running shoes',
      seoDescription: 'A guide.',
    });
  });

  it('collapses newlines pasted into the single-line SERP fields', () => {
    const draft = normalizeCampaignDraft({
      keyword: 'running shoes',
      seoTitle: 'Best\nrunning   shoes',
      seoDescription: 'A guide\n\nto picking a pair.',
    });

    expect(draft.seoTitle).toBe('Best running shoes');
    expect(draft.seoDescription).toBe('A guide to picking a pair.');
  });

  it('leaves an already clean draft untouched', () => {
    const clean = {
      keyword: 'running shoes',
      seoTitle: 'Best running shoes',
      seoDescription: 'A guide to picking a pair.',
    };

    expect(normalizeCampaignDraft(clean)).toEqual(clean);
  });

  it('does not invent content for empty fields', () => {
    expect(
      normalizeCampaignDraft({ keyword: '  ', seoTitle: '', seoDescription: '   ' }),
    ).toEqual({ keyword: '', seoTitle: '', seoDescription: '' });
  });
});

describe('storage ceilings', () => {
  /**
   * The SERP budgets are advisory — the meters warn but never block — so a draft
   * the meter merely flags as "over-limit" must still fit in the database.
   */
  it('sits above the advisory SERP budget for the title', () => {
    expect(CAMPAIGN_TITLE_MAX).toBeGreaterThan(SEO_TITLE_RANGE.max);
  });

  it('sits above the advisory SERP budget for the description', () => {
    expect(CAMPAIGN_DESCRIPTION_MAX).toBeGreaterThan(SEO_DESCRIPTION_RANGE.max);
  });
});
