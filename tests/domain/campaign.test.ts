import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
  type CampaignRow,
  normalizeCampaignDraft,
  normalizeCampaignEdit,
  toPublicCampaign,
} from '@/domain/campaign';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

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

describe('toPublicCampaign', () => {
  const row: CampaignRow = {
    id: 'clx1',
    url: 'https://example.com/product',
    description: 'A standing desk for small flats.',
    targetAudience: 'Remote workers in cities',
    seoTitle: 'Standing desks for small flats',
    seoDescription: 'Compact standing desks that fit a studio.',
    createdAt: new Date('2026-08-05T14:22:10.000Z'),
    _count: { utmLinks: 3, adVariants: 2 },
  };

  it('flattens the relation counts', () => {
    const result = toPublicCampaign(row);

    expect(result.utmLinkCount).toBe(3);
    expect(result.adVariantCount).toBe(2);
  });

  it('reports zero for a campaign with no links or variants', () => {
    const result = toPublicCampaign({ ...row, _count: { utmLinks: 0, adVariants: 0 } });

    expect(result.utmLinkCount).toBe(0);
    expect(result.adVariantCount).toBe(0);
  });

  it('serialises createdAt as an ISO string', () => {
    expect(toPublicCampaign(row).createdAt).toBe('2026-08-05T14:22:10.000Z');
  });

  it('exposes exactly the public field set and nothing else', () => {
    // The endpoint is unauthenticated: a column added to the model later must not
    // reach the public payload just because someone widened the Prisma select.
    expect(Object.keys(toPublicCampaign(row)).sort()).toEqual([
      'adVariantCount',
      'createdAt',
      'description',
      'id',
      'seoDescription',
      'seoTitle',
      'targetAudience',
      'url',
      'utmLinkCount',
    ]);
  });

  it('drops the raw _count object', () => {
    expect(toPublicCampaign(row)).not.toHaveProperty('_count');
  });
});
