export interface SavedCampaign {
  id: string;
  keyword: string;
}

export type SaveCampaignResult =
  | { ok: true; data: SavedCampaign }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type SaveCampaignState = SaveCampaignResult | { ok: false; error: null };

export const initialSaveCampaignState: SaveCampaignState = { ok: false, error: null };
