'use server';

import { Type, type Schema } from '@google/genai';

import { buildSeoPrompt } from '@/domain/seo';
import { GeminiError, generateJson, type GeminiFailureReason } from '@/lib/gemini';
import { generateSeoSchema, seoGenerationSchema } from '@/schemas/seo';

export interface SeoDraft {
  keyword: string;
  seoTitle: string;
  seoDescription: string;
  /** Lets the editor reset itself when a fresh draft arrives. */
  generatedAt: number;
}

export type GenerateSeoResult = { ok: true; data: SeoDraft } | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type GenerateSeoState = GenerateSeoResult | { ok: false; error: null };

export const initialGenerateSeoState: GenerateSeoState = { ok: false, error: null };

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    seoTitle: { type: Type.STRING },
    seoDescription: { type: Type.STRING },
  },
  required: ['seoTitle', 'seoDescription'],
};

const GEMINI_MESSAGES: Record<GeminiFailureReason, string> = {
  timeout: 'The generator took too long to answer. Try again in a moment.',
  quota: 'The generation quota is exhausted for now. Try again later.',
  empty: 'The generator returned nothing usable. Try rephrasing your keyword.',
  unavailable: 'The generator is unavailable right now. Try again in a moment.',
};

export async function generateSeo(
  _previousState: GenerateSeoState,
  formData: FormData,
): Promise<GenerateSeoResult> {
  const parsed = generateSeoSchema.safeParse({ keyword: formData.get('keyword') });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { keyword } = parsed.data;

  try {
    const raw = await generateJson(buildSeoPrompt(keyword), RESPONSE_SCHEMA);
    const generation = seoGenerationSchema.safeParse(JSON.parse(raw));

    if (!generation.success) {
      return { ok: false, error: GEMINI_MESSAGES.empty };
    }

    return {
      ok: true,
      data: {
        keyword,
        seoTitle: generation.data.seoTitle,
        seoDescription: generation.data.seoDescription,
        generatedAt: Date.now(),
      },
    };
  } catch (error) {
    if (error instanceof GeminiError) {
      return { ok: false, error: GEMINI_MESSAGES[error.reason] };
    }

    // Malformed JSON, or anything else we did not anticipate: log server-side,
    // hand the user a plain message, never a stack trace.
    console.error('generateSeo failed', error);
    return { ok: false, error: GEMINI_MESSAGES.unavailable };
  }
}
