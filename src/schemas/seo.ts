import { z } from 'zod';

import { normalizeUrl } from '@/domain/page-analysis';

/** What the URL form submits. The transform hands back a canonical address. */
export const analyzeUrlSchema = z.object({
  url: z
    .string()
    .transform((raw) => normalizeUrl(raw))
    .refine((url): url is string => url !== null, {
      message: 'That does not look like a public web address.',
    }),
});

export type AnalyzeUrlInput = z.infer<typeof analyzeUrlSchema>;

/**
 * What Gemini must hand back. Lengths are not enforced here: the model
 * overshooting its budget is the meter's problem, not a hard failure — the user
 * edits the draft before saving it.
 */
export const pageAnalysisSchema = z.object({
  description: z.string().trim().min(1, 'The analysis came back without a description.'),
  targetAudience: z.string().trim().min(1, 'The analysis came back without an audience.'),
  seoTitle: z.string().trim().min(1, 'The analysis came back without a title.'),
  seoDescription: z.string().trim().min(1, 'The analysis came back without a meta description.'),
});

export type PageAnalysis = z.infer<typeof pageAnalysisSchema>;
