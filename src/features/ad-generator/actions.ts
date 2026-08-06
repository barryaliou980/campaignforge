'use server';

import { revalidatePath } from 'next/cache';
import { Type, type Schema } from '@google/genai';

// The requested count lives inside `buildAdPrompt`, so the action never names it.
import { buildAdPrompt, normalizeAdVariant, selectVariants } from '@/domain/ad-copy';
import { db } from '@/lib/db';
import { GeminiError, generateJson, type GeminiFailureReason } from '@/lib/gemini';
import {
  adGenerationSchema,
  deleteAdVariantSchema,
  generateAdVariantsSchema,
  saveAdVariantSchema,
} from '@/schemas/ad-copy';

import type {
  DeleteAdVariantResult,
  DeleteAdVariantState,
  GenerateAdVariantsResult,
  GenerateAdVariantsState,
  SaveAdVariantResult,
  SaveAdVariantState,
} from './state';

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    variants: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          description: { type: Type.STRING },
          cta: { type: Type.STRING },
        },
        required: ['headline', 'description', 'cta'],
      },
    },
  },
  required: ['variants'],
};

/**
 * Eight variants at once is a much larger response than a single SEO draft.
 * Measured against gemini-3.6-flash: 14.7s for Google, 20.8s for Meta, whose
 * 125-character descriptions produce the most text. The library default of 15s
 * times out on Meta every time, so this call buys headroom over the observed
 * worst case.
 */
const AD_GENERATION_TIMEOUT_MS = 45_000;

/** Every way a generation can fail, from the two layers it passes through. */
type GenerateFailureReason = GeminiFailureReason | 'not-found' | 'none-fit';

const FAILURE_MESSAGES: Record<GenerateFailureReason, string> = {
  'not-found': 'That campaign no longer exists.',
  'none-fit': 'No variant came back within the limits. Try again.',
  quota: 'The generation quota is exhausted for now. Try again later.',
  timeout: 'The generator took too long to answer.',
  empty: 'The generator returned nothing usable. Try again in a moment.',
  unavailable: 'The generator is unavailable right now. Try again in a moment.',
};

/** The ads page owns the variants; the campaign page links to it. */
function revalidateAds(campaignId: string): void {
  revalidatePath(`/campaigns/${campaignId}/ads`);
}

export async function generateAdVariants(
  _previousState: GenerateAdVariantsState,
  formData: FormData,
): Promise<GenerateAdVariantsResult> {
  const parsed = generateAdVariantsSchema.safeParse({
    campaignId: formData.get('campaignId'),
    platform: formData.get('platform'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { campaignId, platform } = parsed.data;

  try {
    // The brief is read from the row, never from the form: a forged POST must not
    // be able to put arbitrary text into the prompt.
    const campaign = await db.campaign.findUnique({
      where: { id: campaignId },
      select: { url: true, description: true, targetAudience: true },
    });

    if (!campaign) {
      return { ok: false, error: FAILURE_MESSAGES['not-found'] };
    }

    const raw = await generateJson(buildAdPrompt(campaign, platform), RESPONSE_SCHEMA, {
      timeoutMs: AD_GENERATION_TIMEOUT_MS,
    });
    const generation = adGenerationSchema.safeParse(JSON.parse(raw));

    if (!generation.success) {
      return { ok: false, error: FAILURE_MESSAGES.empty };
    }

    // Normalise first: trimming alone can bring a field back under its maximum.
    const variants = selectVariants(generation.data.variants.map(normalizeAdVariant), platform);

    if (variants.length === 0) {
      return { ok: false, error: FAILURE_MESSAGES['none-fit'] };
    }

    return { ok: true, data: { platform, variants, generatedAt: Date.now() } };
  } catch (error) {
    if (error instanceof GeminiError) {
      return { ok: false, error: FAILURE_MESSAGES[error.reason] };
    }

    // Malformed JSON, a dropped connection, anything else we did not anticipate:
    // log it server-side, hand the user a plain message, never a stack trace.
    console.error('generateAdVariants failed', error);
    return { ok: false, error: FAILURE_MESSAGES.unavailable };
  }
}

export async function saveAdVariant(
  _previousState: SaveAdVariantState,
  formData: FormData,
): Promise<SaveAdVariantResult> {
  const parsed = saveAdVariantSchema.safeParse({
    campaignId: formData.get('campaignId'),
    platform: formData.get('platform'),
    headline: formData.get('headline'),
    description: formData.get('description'),
    cta: formData.get('cta'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    const variant = await db.adVariant.create({ data: parsed.data, select: { id: true } });

    revalidateAds(parsed.data.campaignId);

    return { ok: true, data: variant };
  } catch (error) {
    // Foreign-key violation on a forged campaignId, connection drop, anything else.
    console.error('saveAdVariant failed', error);
    return { ok: false, error: 'Could not save that variant. Try again in a moment.' };
  }
}

export async function deleteAdVariant(
  _previousState: DeleteAdVariantState,
  formData: FormData,
): Promise<DeleteAdVariantResult> {
  const parsed = deleteAdVariantSchema.safeParse({
    id: formData.get('id'),
    campaignId: formData.get('campaignId'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    await db.adVariant.delete({ where: { id: parsed.data.id } });

    revalidateAds(parsed.data.campaignId);

    return { ok: true };
  } catch (error) {
    console.error('deleteAdVariant failed', error);
    return { ok: false, error: 'Could not delete that variant. Try again in a moment.' };
  }
}
