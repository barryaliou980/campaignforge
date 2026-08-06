/** A stored tracking link as the detail page reads it. */
export interface CampaignUtmLink {
  id: string;
  baseUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  finalUrl: string;
  createdAt: Date;
}

export type UtmField = 'baseUrl' | 'utmSource' | 'utmMedium' | 'utmCampaign';

/**
 * `fieldErrors` extends the house `{ ok, error }` contract rather than replacing
 * it: a four-field form needs a message under each input, and the summary string
 * still feeds the `aria-live` region.
 */
export type CreateUtmLinkResult =
  | { ok: true; data: { id: string; finalUrl: string } }
  | { ok: false; error: string; fieldErrors?: Partial<Record<UtmField, string>> };

/** Pristine form: not a success, not an error yet. */
export type CreateUtmLinkState =
  | CreateUtmLinkResult
  | { ok: false; error: null; fieldErrors?: undefined };

export const initialCreateUtmLinkState: CreateUtmLinkState = {
  ok: false,
  error: null,
};

export type DeleteUtmLinkResult = { ok: true } | { ok: false; error: string };

export type DeleteUtmLinkState = DeleteUtmLinkResult | { ok: false; error: null };

export const initialDeleteUtmLinkState: DeleteUtmLinkState = { ok: false, error: null };
