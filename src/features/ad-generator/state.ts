import type { AdPlatform, AdVariantDraft } from '@/domain/ad-copy';

/** A stored variant as the ads page reads it. */
export interface CampaignAdVariant {
  id: string;
  platform: AdPlatform;
  headline: string;
  description: string;
  cta: string;
  createdAt: Date;
}

/**
 * One generation. It carries its own platform rather than letting the UI read the
 * radio button: switching the selector after a generation would otherwise point
 * the meters at the wrong budgets and save a Google variant as a Meta one.
 */
export interface AdVariantSet {
  platform: AdPlatform;
  variants: AdVariantDraft[];
  /** Lets the editor reset itself when a fresh generation arrives. */
  generatedAt: number;
}

export type GenerateAdVariantsResult =
  | { ok: true; data: AdVariantSet }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type GenerateAdVariantsState = GenerateAdVariantsResult | { ok: false; error: null };

export const initialGenerateAdVariantsState: GenerateAdVariantsState = {
  ok: false,
  error: null,
};

export type SaveAdVariantResult =
  | { ok: true; data: { id: string } }
  | { ok: false; error: string };

export type SaveAdVariantState = SaveAdVariantResult | { ok: false; error: null };

export const initialSaveAdVariantState: SaveAdVariantState = { ok: false, error: null };

export type DeleteAdVariantResult = { ok: true } | { ok: false; error: string };

export type DeleteAdVariantState = DeleteAdVariantResult | { ok: false; error: null };

export const initialDeleteAdVariantState: DeleteAdVariantState = { ok: false, error: null };
