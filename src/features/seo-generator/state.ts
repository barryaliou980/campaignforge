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
