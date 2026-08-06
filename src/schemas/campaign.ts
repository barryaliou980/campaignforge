import { z } from 'zod';

import {
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_KEYWORD_MAX,
  CAMPAIGN_TITLE_MAX,
  normalizeCampaignDraft,
} from '@/domain/campaign';
import { KEYWORD_RANGE } from '@/domain/seo';

/**
 * What the draft editor submits. Normalisation runs first so the length checks
 * measure the string we actually store, not the whitespace around it.
 */
export const saveCampaignSchema = z
  .object({
    keyword: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
  })
  .transform(normalizeCampaignDraft)
  .pipe(
    z.object({
      keyword: z
        .string()
        .min(KEYWORD_RANGE.min, 'The keyword is missing.')
        .max(CAMPAIGN_KEYWORD_MAX, `Keep the keyword under ${CAMPAIGN_KEYWORD_MAX} characters.`),
      seoTitle: z
        .string()
        .min(1, 'The SEO title cannot be empty.')
        .max(CAMPAIGN_TITLE_MAX, `Keep the title under ${CAMPAIGN_TITLE_MAX} characters.`),
      seoDescription: z
        .string()
        .min(1, 'The meta description cannot be empty.')
        .max(
          CAMPAIGN_DESCRIPTION_MAX,
          `Keep the description under ${CAMPAIGN_DESCRIPTION_MAX} characters.`,
        ),
    }),
  );

export type SaveCampaignInput = z.infer<typeof saveCampaignSchema>;
