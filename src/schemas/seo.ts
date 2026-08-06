import { z } from 'zod';

import { KEYWORD_RANGE, normalizeKeyword } from '@/domain/seo';

/** What the keyword form submits. */
export const generateSeoSchema = z.object({
  keyword: z
    .string()
    .transform(normalizeKeyword)
    .pipe(
      z
        .string()
        .min(KEYWORD_RANGE.min, `Enter at least ${KEYWORD_RANGE.min} characters.`)
        .max(KEYWORD_RANGE.max, `Keep the keyword under ${KEYWORD_RANGE.max} characters.`),
    ),
});

export type GenerateSeoInput = z.infer<typeof generateSeoSchema>;

/**
 * What Gemini must hand back. Lengths are not enforced here: the model
 * overshooting its budget is the meter's problem, not a hard failure — the user
 * edits the draft before saving it.
 */
export const seoGenerationSchema = z.object({
  seoTitle: z.string().trim().min(1, 'The generator returned an empty title.'),
  seoDescription: z.string().trim().min(1, 'The generator returned an empty description.'),
});

export type SeoGeneration = z.infer<typeof seoGenerationSchema>;
