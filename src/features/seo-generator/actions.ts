'use server';

import { Type, type Schema } from '@google/genai';

import { buildAnalysisPrompt, extractPageContent, hasEnoughContent } from '@/domain/page-analysis';
import { GeminiError, generateJson, type GeminiFailureReason } from '@/lib/gemini';
import { PageFetchError, fetchPageHtml, type PageFetchReason } from '@/lib/page-fetcher';
import { analyzeUrlSchema, pageAnalysisSchema } from '@/schemas/seo';

import type { AnalyzeUrlResult, AnalyzeUrlState } from './state';

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    description: { type: Type.STRING },
    targetAudience: { type: Type.STRING },
    seoTitle: { type: Type.STRING },
    seoDescription: { type: Type.STRING },
  },
  required: ['description', 'targetAudience', 'seoTitle', 'seoDescription'],
};

/** Every way the analysis can fail, from the three layers it passes through. */
type AnalyzeFailureReason = PageFetchReason | 'too-thin' | GeminiFailureReason;

const FAILURE_MESSAGES: Record<AnalyzeFailureReason, string> = {
  'invalid-url': 'That does not look like a public web address.',
  'not-found': 'We could not find that page (404). Check the address.',
  unreachable: 'That page could not be reached.',
  timeout: 'The page took too long to answer.',
  'not-html': 'That link is not a web page we can read.',
  'too-thin': 'There is not enough readable text on that page to analyse.',
  quota: 'The analysis quota is exhausted for now. Try again later.',
  empty: 'The analysis returned nothing usable. Try again in a moment.',
  unavailable: 'The analyser is unavailable right now. Try again in a moment.',
};

export async function analyzeUrl(
  _previousState: AnalyzeUrlState,
  formData: FormData,
): Promise<AnalyzeUrlResult> {
  const parsed = analyzeUrlSchema.safeParse({ url: formData.get('url') });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { url } = parsed.data;

  try {
    const extract = extractPageContent(await fetchPageHtml(url));

    if (!hasEnoughContent(extract)) {
      return { ok: false, error: FAILURE_MESSAGES['too-thin'] };
    }

    const raw = await generateJson(buildAnalysisPrompt(extract, url), RESPONSE_SCHEMA);
    const analysis = pageAnalysisSchema.safeParse(JSON.parse(raw));

    if (!analysis.success) {
      return { ok: false, error: FAILURE_MESSAGES.empty };
    }

    return {
      ok: true,
      data: { url, ...analysis.data, generatedAt: Date.now() },
    };
  } catch (error) {
    if (error instanceof PageFetchError || error instanceof GeminiError) {
      return { ok: false, error: FAILURE_MESSAGES[error.reason] };
    }

    // Malformed JSON, or anything else we did not anticipate: log server-side,
    // hand the user a plain message, never a stack trace.
    console.error('analyzeUrl failed', error);
    return { ok: false, error: FAILURE_MESSAGES.unavailable };
  }
}
