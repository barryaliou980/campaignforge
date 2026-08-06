import { z } from 'zod';

import {
  CAMPAIGN_AUDIENCE_MAX,
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
  CAMPAIGN_URL_MAX,
  normalizeCampaignDraft,
  normalizeCampaignEdit,
} from '@/domain/campaign';

/**
 * The four fields the detail page can change. Normalisation runs first so the
 * length checks measure the string we actually store, not the whitespace around it.
 */
const editableFields = {
  description: z
    .string()
    .min(1, 'The description cannot be empty.')
    .max(
      CAMPAIGN_DESCRIPTION_MAX,
      `Keep the description under ${CAMPAIGN_DESCRIPTION_MAX} characters.`,
    ),
  targetAudience: z
    .string()
    .min(1, 'The target audience cannot be empty.')
    .max(CAMPAIGN_AUDIENCE_MAX, `Keep the audience under ${CAMPAIGN_AUDIENCE_MAX} characters.`),
  seoTitle: z
    .string()
    .min(1, 'The SEO title cannot be empty.')
    .max(CAMPAIGN_SEO_TITLE_MAX, `Keep the title under ${CAMPAIGN_SEO_TITLE_MAX} characters.`),
  seoDescription: z
    .string()
    .min(1, 'The meta description cannot be empty.')
    .max(
      CAMPAIGN_SEO_DESCRIPTION_MAX,
      `Keep the meta description under ${CAMPAIGN_SEO_DESCRIPTION_MAX} characters.`,
    ),
};

/** What the draft editor submits. */
export const saveCampaignSchema = z
  .object({
    url: z.string(),
    description: z.string(),
    targetAudience: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
  })
  .transform(normalizeCampaignDraft)
  .pipe(
    z.object({
      url: z
        .string()
        .min(1, 'The source URL is missing.')
        .max(CAMPAIGN_URL_MAX, `Keep the URL under ${CAMPAIGN_URL_MAX} characters.`),
      ...editableFields,
    }),
  );

export type SaveCampaignInput = z.infer<typeof saveCampaignSchema>;

/**
 * What the detail page submits. `url` is deliberately absent: it is the key the
 * analysis was derived from, so an edit can never repoint a campaign elsewhere.
 */
export const updateCampaignSchema = z
  .object({
    id: z.string(),
    description: z.string(),
    targetAudience: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
  })
  .transform(({ id, ...edit }) => ({ id: id.trim(), ...normalizeCampaignEdit(edit) }))
  .pipe(
    z.object({
      id: z.string().min(1, 'The campaign is missing.'),
      ...editableFields,
    }),
  );

export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;

/** What the delete dialog submits. The id is the whole payload. */
export const deleteCampaignSchema = z.object({
  id: z.string().min(1, 'The campaign is missing.'),
});

export type DeleteCampaignInput = z.infer<typeof deleteCampaignSchema>;
