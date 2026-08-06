import { z } from 'zod';

import {
  AD_CTA_MAX,
  AD_DESCRIPTION_MAX,
  AD_HEADLINE_MAX,
  AD_PLATFORM_VALUES,
  normalizeAdVariant,
} from '@/domain/ad-copy';

/** The tuple comes straight from the domain, so the vocabulary cannot drift. */
const platformSchema = z.enum(AD_PLATFORM_VALUES, { message: 'Pick a platform.' });

/** What the generate form submits. */
export const generateAdVariantsSchema = z.object({
  campaignId: z.string().min(1, 'The campaign is missing.'),
  platform: platformSchema,
});

export type GenerateAdVariantsInput = z.infer<typeof generateAdVariantsSchema>;

/**
 * One variant as Gemini returns it. Lengths are deliberately not checked here:
 * a variant over budget is dropped by `selectVariants`, which is a filtering rule,
 * not a validation failure.
 */
export const adVariantSchema = z.object({
  headline: z.string().trim().min(1, 'The generator returned an empty headline.'),
  description: z.string().trim().min(1, 'The generator returned an empty description.'),
  cta: z.string().trim().min(1, 'The generator returned an empty call to action.'),
});

export const adGenerationSchema = z.object({
  variants: z.array(adVariantSchema).min(1, 'The generator returned no variants.'),
});

export type AdGeneration = z.infer<typeof adGenerationSchema>;

/** What the Keep button submits. Normalisation runs before the ceilings are measured. */
export const saveAdVariantSchema = z
  .object({
    campaignId: z.string(),
    platform: platformSchema,
    headline: z.string(),
    description: z.string(),
    cta: z.string(),
  })
  .transform(({ campaignId, platform, ...draft }) => ({
    campaignId: campaignId.trim(),
    platform,
    ...normalizeAdVariant(draft),
  }))
  .pipe(
    z.object({
      campaignId: z.string().min(1, 'The campaign is missing.'),
      platform: platformSchema,
      headline: z
        .string()
        .min(1, 'The headline cannot be empty.')
        .max(AD_HEADLINE_MAX, `Keep the headline under ${AD_HEADLINE_MAX} characters.`),
      description: z
        .string()
        .min(1, 'The description cannot be empty.')
        .max(AD_DESCRIPTION_MAX, `Keep the description under ${AD_DESCRIPTION_MAX} characters.`),
      cta: z
        .string()
        .min(1, 'The call to action cannot be empty.')
        .max(AD_CTA_MAX, `Keep the call to action under ${AD_CTA_MAX} characters.`),
    }),
  );

export type SaveAdVariantInput = z.infer<typeof saveAdVariantSchema>;

export const deleteAdVariantSchema = z.object({
  id: z.string().min(1, 'The variant is missing.'),
  campaignId: z.string().min(1, 'The campaign is missing.'),
});

export type DeleteAdVariantInput = z.infer<typeof deleteAdVariantSchema>;
