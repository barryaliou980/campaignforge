import Link from 'next/link';
import { ExternalLink, Megaphone } from 'lucide-react';

import { deriveUtmCampaignSlug } from '@/domain/page-analysis';
import { UtmLinkForm } from '@/features/utm-builder/components/utm-link-form';
import { UtmLinkList } from '@/features/utm-builder/components/utm-link-list';
import type { CampaignUtmLink } from '@/features/utm-builder/state';

import { CampaignEditForm } from './campaign-edit-form';

export type { CampaignUtmLink };

export interface CampaignDetailData {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  updatedAt: Date;
  utmLinks: CampaignUtmLink[];
}

/** Fixed locale and zone so the server render and the client hydration agree. */
const formatDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

interface CampaignDetailProps {
  campaign: CampaignDetailData;
}

/**
 * `createdAt` is a Postgres default while `updatedAt` is stamped by the Prisma
 * client, so a freshly created row has two timestamps a few milliseconds apart.
 * Only a gap wider than this counts as a genuine edit.
 */
const EDIT_THRESHOLD_MS = 2_000;

export function CampaignDetail({ campaign }: CampaignDetailProps) {
  const wasEdited =
    campaign.updatedAt.getTime() - campaign.createdAt.getTime() > EDIT_THRESHOLD_MS;

  return (
    <div className="grid gap-10">
      <header className="grid gap-3">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <a
            href={campaign.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-mono text-xs underline underline-offset-4"
          >
            {campaign.url}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
          <span aria-hidden="true">·</span>
          <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
            saved {formatDate.format(campaign.createdAt)}
          </time>
          {wasEdited ? (
            <>
              <span aria-hidden="true">·</span>
              <time dateTime={campaign.updatedAt.toISOString()} className="text-xs">
                edited {formatDate.format(campaign.updatedAt)}
              </time>
            </>
          ) : null}
        </p>
        <h1>{campaign.seoTitle}</h1>
      </header>

      <section aria-labelledby="campaign-copy-heading" className="grid gap-4">
        <h2 id="campaign-copy-heading" className="text-lg">
          Campaign copy
        </h2>

        <CampaignEditForm campaign={campaign} />

        <Link
          href={`/campaigns/${campaign.id}/ads`}
          className="inline-flex items-center gap-2 justify-self-start text-sm font-medium text-primary underline underline-offset-4"
        >
          <Megaphone className="size-4" aria-hidden="true" />
          Write ad variants from this campaign
        </Link>
      </section>

      <section aria-labelledby="utm-links-heading" className="grid gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="utm-links-heading" className="text-lg">
            Tracking links
          </h2>
          {campaign.utmLinks.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {campaign.utmLinks.length} {campaign.utmLinks.length === 1 ? 'link' : 'links'}
            </p>
          ) : null}
        </div>

        <UtmLinkForm
          campaignId={campaign.id}
          defaultBaseUrl={campaign.url}
          defaultUtmCampaign={deriveUtmCampaignSlug(campaign.url)}
        />

        <UtmLinkList links={campaign.utmLinks} campaignId={campaign.id} />
      </section>
    </div>
  );
}
