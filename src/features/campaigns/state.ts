export interface SavedCampaign {
  id: string;
  url: string;
}

export type SaveCampaignResult =
  | { ok: true; data: SavedCampaign }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type SaveCampaignState = SaveCampaignResult | { ok: false; error: null };

export const initialSaveCampaignState: SaveCampaignState = { ok: false, error: null };

export type UpdateCampaignResult =
  | { ok: true; data: { id: string } }
  | { ok: false; error: string };

export type UpdateCampaignState = UpdateCampaignResult | { ok: false; error: null };

export const initialUpdateCampaignState: UpdateCampaignState = { ok: false, error: null };
