import { describe, expect, it } from 'vitest';

import { AD_CTA_MAX, AD_DESCRIPTION_MAX, AD_HEADLINE_MAX, AD_PLATFORMS } from '@/domain/ad-copy';

import {
  adGenerationSchema,
  deleteAdVariantSchema,
  generateAdVariantsSchema,
  saveAdVariantSchema,
} from '@/schemas/ad-copy';

describe('generateAdVariantsSchema', () => {
  it('accepts a declared platform', () => {
    expect(
      generateAdVariantsSchema.safeParse({ campaignId: 'c1', platform: 'google' }).success,
    ).toBe(true);
  });

  it('rejects an unknown platform', () => {
    expect(
      generateAdVariantsSchema.safeParse({ campaignId: 'c1', platform: 'tiktok' }).success,
    ).toBe(false);
  });

  it('rejects a missing campaign', () => {
    expect(
      generateAdVariantsSchema.safeParse({ campaignId: '', platform: 'google' }).success,
    ).toBe(false);
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(
      generateAdVariantsSchema.safeParse({ campaignId: 42, platform: 'google' }).success,
    ).toBe(false);
  });
});

describe('adGenerationSchema', () => {
  const variant = {
    headline: 'Best running shoes',
    description: 'Arch support that holds up all day long.',
    cta: 'Shop now',
  };

  it('accepts a well-formed reply', () => {
    expect(adGenerationSchema.safeParse({ variants: [variant] }).success).toBe(true);
  });

  it('rejects an empty field from the model', () => {
    expect(adGenerationSchema.safeParse({ variants: [{ ...variant, cta: '   ' }] }).success).toBe(
      false,
    );
  });

  it('rejects a missing field from the model', () => {
    expect(
      adGenerationSchema.safeParse({ variants: [{ headline: 'a', description: 'b' }] }).success,
    ).toBe(false);
  });

  it('rejects a reply carrying no variants', () => {
    expect(adGenerationSchema.safeParse({ variants: [] }).success).toBe(false);
  });

  /** Budgets are selectVariants' job, not validation's. */
  it('does not enforce the platform budgets', () => {
    const long = { ...variant, headline: 'a'.repeat(120) };

    expect(adGenerationSchema.safeParse({ variants: [long] }).success).toBe(true);
  });
});

describe('saveAdVariantSchema', () => {
  const valid = {
    campaignId: 'clx0000000000000000000000',
    platform: 'google',
    headline: 'Best running shoes',
    description: 'Arch support that holds up all day long.',
    cta: 'Shop now',
  };

  it('accepts a well-formed variant unchanged', () => {
    const result = saveAdVariantSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(valid);
  });

  it('normalises before measuring', () => {
    const result = saveAdVariantSchema.safeParse({ ...valid, headline: '  Best   shoes  ' });

    expect(result.success && result.data.headline).toBe('Best shoes');
  });

  /** The meters warn past the platform budget; they must never block the save. */
  it('still accepts a headline the meter flags as over budget', () => {
    const overBudget = 'a'.repeat(AD_PLATFORMS.google.headline.max + 20);

    expect(saveAdVariantSchema.safeParse({ ...valid, headline: overBudget }).success).toBe(true);
  });

  it('rejects a headline past the storage ceiling', () => {
    expect(
      saveAdVariantSchema.safeParse({ ...valid, headline: 'a'.repeat(AD_HEADLINE_MAX + 1) })
        .success,
    ).toBe(false);
  });

  it('rejects a description past the storage ceiling', () => {
    expect(
      saveAdVariantSchema.safeParse({
        ...valid,
        description: 'a'.repeat(AD_DESCRIPTION_MAX + 1),
      }).success,
    ).toBe(false);
  });

  it('rejects a call to action past the storage ceiling', () => {
    expect(
      saveAdVariantSchema.safeParse({ ...valid, cta: 'a'.repeat(AD_CTA_MAX + 1) }).success,
    ).toBe(false);
  });

  it('rejects a headline that is only whitespace', () => {
    const result = saveAdVariantSchema.safeParse({ ...valid, headline: '   ' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/headline cannot be empty/i);
  });

  it('rejects an unknown platform', () => {
    expect(saveAdVariantSchema.safeParse({ ...valid, platform: 'tiktok' }).success).toBe(false);
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(saveAdVariantSchema.safeParse({ ...valid, headline: 42 }).success).toBe(false);
    expect(saveAdVariantSchema.safeParse({ ...valid, headline: null }).success).toBe(false);
  });
});

describe('deleteAdVariantSchema', () => {
  it('accepts an id and a campaign', () => {
    expect(deleteAdVariantSchema.safeParse({ id: 'v1', campaignId: 'c1' }).success).toBe(true);
  });

  it('requires the variant', () => {
    expect(deleteAdVariantSchema.safeParse({ id: '', campaignId: 'c1' }).success).toBe(false);
  });

  it('requires the campaign, which the revalidation needs', () => {
    expect(deleteAdVariantSchema.safeParse({ id: 'v1', campaignId: '' }).success).toBe(false);
  });
});
