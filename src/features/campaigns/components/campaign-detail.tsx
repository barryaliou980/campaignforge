import Link from 'next/link';
import { ArrowRight, ExternalLink } from 'lucide-react';

import { BackLink } from '@/components/shared/back-link';
import { PageHeader } from '@/components/shared/page-shell';
import { Section } from '@/components/shared/section';
import { deriveUtmCampaignSlug } from '@/domain/page-analysis';
import { UtmLinkForm } from '@/features/utm-builder/components/utm-link-form';
import { UtmLinkList } from '@/features/utm-builder/components/utm-link-list';
import type { CampaignUtmLink } from '@/features/utm-builder/state';

import { CampaignDeleteDialog } from './campaign-delete-dialog';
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
  adVariantCount: number;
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
    <>
      <PageHeader
        eyebrow="Step 02 · Campaign"
        back={<BackLink href="/campaigns">All campaigns</BackLink>}
        title={<h1 className="text-3xl sm:text-[2.5rem]">{campaign.seoTitle}</h1>}
      >
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <a
            href={campaign.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-mono text-xs break-all underline underline-offset-4"
          >
            {campaign.url}
            <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
          </a>
          <span className="eyebrow">
            <time dateTime={campaign.createdAt.toISOString()}>
              saved {formatDate.format(campaign.createdAt)}
            </time>
            {wasEdited ? (
              <>
                <span aria-hidden="true"> · </span>
                <time dateTime={campaign.updatedAt.toISOString()}>
                  edited {formatDate.format(campaign.updatedAt)}
                </time>
              </>
            ) : null}
          </span>
        </p>
      </PageHeader>

      <div className="grid gap-10 sm:gap-14">
        <Section label="Campaign copy" id="campaign-copy-heading">
          <CampaignEditForm campaign={campaign} />

          {/* The next stage of the pipeline, stated as a step rather than a link. */}
          <Link
            href={`/campaigns/${campaign.id}/ads`}
            className="border-border hover:bg-card group flex items-center justify-between gap-4 border p-4 transition-colors sm:p-5"
          >
            <span className="grid gap-1">
              <span className="eyebrow">Step 03 · Ads</span>
              <span className="font-semibold">Write ad variants from this campaign</span>
            </span>
            <ArrowRight
              className="size-4 shrink-0 transition-transform group-hover:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </Section>

        <Section
          label="Tracking links"
          id="utm-links-heading"
          meta={
            campaign.utmLinks.length === 0
              ? 'none'
              : `${campaign.utmLinks.length} ${campaign.utmLinks.length === 1 ? 'link' : 'links'}`
          }
        >
          <UtmLinkForm
            campaignId={campaign.id}
            defaultBaseUrl={campaign.url}
            defaultUtmCampaign={deriveUtmCampaignSlug(campaign.url)}
          />

          <UtmLinkList links={campaign.utmLinks} campaignId={campaign.id} />
        </Section>

        {/*
          Last on the page and behind its own label, so the destructive control
          is somewhere you arrive deliberately rather than something you pass on
          the way to the tracking links.
        */}
        <Section label="Danger zone" id="danger-zone-heading">
          <p className="text-muted-foreground max-w-prose text-sm">
            Deleting this campaign also removes its tracking links and its ad variants.
            This cannot be undone.
          </p>

          {/* `Section` lays its children out on a grid, so a bare button would
              stretch to the full column width. */}
          <div>
            <CampaignDeleteDialog
              campaignId={campaign.id}
              seoTitle={campaign.seoTitle}
              utmLinkCount={campaign.utmLinks.length}
              adVariantCount={campaign.adVariantCount}
            />
          </div>
        </Section>
      </div>
    </>
  );
}
