import { z } from 'zod';

import {
  BASE_URL_MAX,
  type BaseUrlError,
  UTM_VALUE_MAX,
  normalizeBaseUrl,
  slugifyUtmValue,
} from '@/domain/utm';

/**
 * The domain reports *what* is wrong with a base URL; saying it to a human is a
 * presentation concern, so the wording lives here.
 */
const BASE_URL_MESSAGE: Record<BaseUrlError, string> = {
  empty: 'Enter the page this link should point to.',
  invalid: 'That does not look like a valid URL.',
  'unsupported-scheme': 'Only http and https links can be tracked.',
};

const UTM_LABEL = {
  utmSource: 'source',
  utmMedium: 'medium',
  utmCampaign: 'campaign',
} as const;

type UtmKey = keyof typeof UTM_LABEL;

const rawUtmLink = z.object({
  campaignId: z.string().min(1, 'The campaign is missing.'),
  baseUrl: z.string().max(BASE_URL_MAX, `Keep the URL under ${BASE_URL_MAX} characters.`),
  utmSource: z.string(),
  utmMedium: z.string(),
  utmCampaign: z.string(),
});

/**
 * What the builder form submits. Normalisation runs inside the transform so the
 * length checks measure the slug we actually store, not what was typed.
 */
export const createUtmLinkSchema = rawUtmLink.transform((raw, ctx) => {
  const base = normalizeBaseUrl(raw.baseUrl);

  if (!base.ok) {
    ctx.addIssue({
      code: 'custom',
      path: ['baseUrl'],
      message: BASE_URL_MESSAGE[base.reason],
    });

    return z.NEVER;
  }

  const slugs = {} as Record<UtmKey, string>;
  let failed = false;

  for (const key of Object.keys(UTM_LABEL) as UtmKey[]) {
    const slug = slugifyUtmValue(raw[key]);

    if (!slug) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `Enter a campaign ${UTM_LABEL[key]}.`,
      });
      failed = true;
      continue;
    }

    if (slug.length > UTM_VALUE_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `Keep the ${UTM_LABEL[key]} under ${UTM_VALUE_MAX} characters.`,
      });
      failed = true;
      continue;
    }

    slugs[key] = slug;
  }

  if (failed) {
    return z.NEVER;
  }

  return {
    campaignId: raw.campaignId,
    baseUrl: base.url,
    utmSource: slugs.utmSource,
    utmMedium: slugs.utmMedium,
    utmCampaign: slugs.utmCampaign,
  };
});

export type CreateUtmLinkInput = z.infer<typeof createUtmLinkSchema>;

export const deleteUtmLinkSchema = z.object({
  id: z.string().min(1, 'The link is missing.'),
  campaignId: z.string().min(1, 'The campaign is missing.'),
});

export type DeleteUtmLinkInput = z.infer<typeof deleteUtmLinkSchema>;
