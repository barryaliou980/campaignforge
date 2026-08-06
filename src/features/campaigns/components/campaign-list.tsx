import Link from 'next/link';
import { Sparkles } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface CampaignListItem {
  id: string;
  url: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number };
}

/** Fixed locale so the server render and the client hydration agree. */
const formatDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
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

interface CampaignListProps {
  campaigns: CampaignListItem[];
}

export function CampaignList({ campaigns }: CampaignListProps) {
  if (campaigns.length === 0) {
    return (
      <Card className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card/50">
        <div className="flex size-12 items-center justify-center rounded-full bg-muted/80 text-muted-foreground">
          <Sparkles className="size-6 text-primary" aria-hidden="true" />
        </div>
        <CardTitle className="text-base font-semibold">No saved campaigns yet</CardTitle>
        <p className="max-w-md text-sm text-muted-foreground">
          Analyze a page URL on the home page, edit the AI recommendations, and save your campaign — it will appear here for UTM and Ad Copy generation.
        </p>
        <Link
          href="/"
          className="mt-2 inline-flex min-h-[44px] items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          Analyze your first page
        </Link>
      </Card>
    );
  }

  return (
    <ul className="grid gap-4">
      {campaigns.map((campaign) => (
        <li key={campaign.id}>
          {/*
            The card is `relative` and the title link stretches over it, so the whole
            card is clickable while screen readers still see a single link.
          */}
          <Card className="relative transition-all hover:border-primary/50 hover:shadow-xs focus-within:border-primary focus-within:ring-2 focus-within:ring-ring/50">
            <CardHeader>
              <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-xs font-medium text-foreground/80">{toHost(campaign.url)}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
                  {formatDate.format(campaign.createdAt)}
                </time>
                {campaign._count.utmLinks > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center rounded-full bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {campaign._count.utmLinks}{' '}
                      {campaign._count.utmLinks === 1 ? 'UTM link' : 'UTM links'}
                    </span>
                  </>
                ) : null}
              </CardDescription>
              <CardTitle className="text-base leading-snug">
                <Link
                  href={`/campaigns/${campaign.id}`}
                  className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none"
                >
                  {campaign.seoTitle}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground line-clamp-2">{campaign.seoDescription}</p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
