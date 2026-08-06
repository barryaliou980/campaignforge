export interface CampaignAnalysisDraft {
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  /** Lets the editor reset itself when a fresh analysis arrives. */
  generatedAt: number;
}

export type AnalyzeUrlResult =
  | { ok: true; data: CampaignAnalysisDraft }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type AnalyzeUrlState = AnalyzeUrlResult | { ok: false; error: null };

export const initialAnalyzeUrlState: AnalyzeUrlState = { ok: false, error: null };
