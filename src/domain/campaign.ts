/**
 * Campaign business rules. Pure by contract — no framework imports, no I/O.
 */

import { KEYWORD_RANGE } from './seo';

export interface CampaignDraft {
  keyword: string;
  seoTitle: string;
  seoDescription: string;
}

/**
 * Hard ceilings for what we accept into the database. They are deliberately far
 * above the advisory SERP budgets in `seo.ts`: those budgets drive the meters,
 * which warn but never block, so an "over-limit" draft must still be savable.
 */
export const CAMPAIGN_TITLE_MAX = 200;
export const CAMPAIGN_DESCRIPTION_MAX = 400;
export const CAMPAIGN_KEYWORD_MAX = KEYWORD_RANGE.max;

/** Title and description render on a single SERP line, so no inner newlines survive. */
function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeCampaignDraft(draft: CampaignDraft): CampaignDraft {
  return {
    keyword: collapseWhitespace(draft.keyword),
    seoTitle: collapseWhitespace(draft.seoTitle),
    seoDescription: collapseWhitespace(draft.seoDescription),
  };
}
