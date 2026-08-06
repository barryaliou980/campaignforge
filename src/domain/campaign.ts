/**
 * Campaign business rules. Pure by contract — no framework imports, no I/O.
 */

export interface CampaignDraft {
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
}

/** What the detail page can change. The source url is not editable. */
export type CampaignEdit = Omit<CampaignDraft, 'url'>;

/**
 * Hard ceilings for what we accept into the database. They are deliberately far
 * above the advisory SERP budgets in `seo.ts`: those budgets drive the meters,
 * which warn but never block, so an "over-limit" draft must still be savable.
 */
export const CAMPAIGN_URL_MAX = 2000;
export const CAMPAIGN_DESCRIPTION_MAX = 1000;
export const CAMPAIGN_AUDIENCE_MAX = 1000;
export const CAMPAIGN_SEO_TITLE_MAX = 200;
export const CAMPAIGN_SEO_DESCRIPTION_MAX = 400;

/** Every stored field is single-line prose, so no inner newline survives. */
function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeCampaignEdit(edit: CampaignEdit): CampaignEdit {
  return {
    description: collapseWhitespace(edit.description),
    targetAudience: collapseWhitespace(edit.targetAudience),
    seoTitle: collapseWhitespace(edit.seoTitle),
    seoDescription: collapseWhitespace(edit.seoDescription),
  };
}

export function normalizeCampaignDraft(draft: CampaignDraft): CampaignDraft {
  return {
    url: collapseWhitespace(draft.url),
    ...normalizeCampaignEdit(draft),
  };
}

/**
 * The row shape `GET /api/campaigns` selects. Declared here rather than derived
 * from Prisma's types so this file keeps its no-framework-imports contract.
 */
export interface CampaignRow {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number; adVariants: number };
}

/** What the public endpoint is allowed to return. */
export interface PublicCampaign {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  utmLinkCount: number;
  adVariantCount: number;
}

/**
 * Shape a stored campaign into its public form: relation counts flattened,
 * timestamp serialised, every field named explicitly so widening the query
 * cannot silently widen the payload.
 */
export function toPublicCampaign(row: CampaignRow): PublicCampaign {
  return {
    id: row.id,
    url: row.url,
    description: row.description,
    targetAudience: row.targetAudience,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    createdAt: row.createdAt.toISOString(),
    utmLinkCount: row._count.utmLinks,
    adVariantCount: row._count.adVariants,
  };
}
