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

/**
 * No `ok: true` variant, unlike the other actions here: `deleteCampaign` ends in
 * a `redirect`, so a success never renders on the client. An `ok: true` branch
 * would be unreachable code that every consumer still has to narrow against.
 */
export type DeleteCampaignResult = { ok: false; error: string };

export type DeleteCampaignState = DeleteCampaignResult | { ok: false; error: null };

export const initialDeleteCampaignState: DeleteCampaignState = { ok: false, error: null };
