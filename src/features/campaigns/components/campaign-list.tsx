import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { buttonVariants } from '@/components/ui/button';

export interface CampaignListItem {
  id: string;
  url: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number; adVariants: number };
}

/** Fixed locale so the server render and the client hydration agree. */
const formatDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

/** The bare host reads better in a list than a full URL with its path and query. */
function toHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

/** What a campaign carries, said only when it carries something. */
function toAssetSummary(counts: CampaignListItem['_count']): string | null {
  const parts: string[] = [];

  if (counts.utmLinks > 0) {
    parts.push(`${counts.utmLinks} ${counts.utmLinks === 1 ? 'link' : 'links'}`);
  }

  if (counts.adVariants > 0) {
    parts.push(`${counts.adVariants} ${counts.adVariants === 1 ? 'ad' : 'ads'}`);
  }

  return parts.length === 0 ? null : parts.join(' · ');
}

interface CampaignListProps {
  campaigns: CampaignListItem[];
}

/**
 * A ruled index rather than a stack of cards: these rows are a log of saved
 * work, and hairlines let the eye run down the titles without a border box
 * around every entry.
 */
export function CampaignList({ campaigns }: CampaignListProps) {
  if (campaigns.length === 0) {
    return (
      <EmptyState
        label="No campaigns"
        title="Nothing saved yet"
        action={
          <Link href="/" className={buttonVariants({ size: 'sm' })}>
            Analyse a page
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        }
      >
        Analyse a page on the Generate tab and save the draft. Saved campaigns land here,
        newest first, ready for tracking links and ad copy.
      </EmptyState>
    );
  }

  return (
    <ul className="border-border border-t">
      {campaigns.map((campaign) => {
        const assets = toAssetSummary(campaign._count);

        return (
          <li key={campaign.id} className="border-border border-b">
            {/*
              The row is `relative` and the title link stretches over it, so the
              whole row is clickable while screen readers still see a single link.
            */}
            <article className="hover:bg-card focus-within:bg-card relative grid gap-1.5 px-3 py-5 transition-colors sm:px-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="eyebrow">
                  <span className="text-foreground">{toHost(campaign.url)}</span>
                  <span aria-hidden="true"> · </span>
                  <time dateTime={campaign.createdAt.toISOString()}>
                    {formatDate.format(campaign.createdAt)}
                  </time>
                </p>
                {assets ? <p className="eyebrow tabular-nums">{assets}</p> : null}
              </div>

              <h3 className="text-lg leading-snug">
                <Link
                  href={`/campaigns/${campaign.id}`}
                  className="after:absolute after:inset-0 focus-visible:outline-none"
                >
                  {campaign.seoTitle}
                </Link>
              </h3>

              <p className="text-muted-foreground line-clamp-2 max-w-prose text-sm">
                {campaign.seoDescription}
              </p>
            </article>
          </li>
        );
      })}
    </ul>
  );
}
