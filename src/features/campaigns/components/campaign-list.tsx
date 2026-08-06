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
      <div className="grid justify-items-center gap-3 rounded-lg border border-dashed p-10 text-center">
        <Sparkles className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">No campaigns yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Analyse a page URL, edit what comes back, and save it — it will show up here.
        </p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Analyse your first page
        </Link>
      </div>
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
          <Card className="relative transition-colors hover:border-primary/40 focus-within:border-primary/40">
            <CardHeader>
              <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-xs">{toHost(campaign.url)}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
                  {formatDate.format(campaign.createdAt)}
                </time>
                {campaign._count.utmLinks > 0 ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-xs">
                      {campaign._count.utmLinks}{' '}
                      {campaign._count.utmLinks === 1 ? 'link' : 'links'}
                    </span>
                  </>
                ) : null}
              </CardDescription>
              <CardTitle className="text-base leading-snug">
                <Link
                  href={`/campaigns/${campaign.id}`}
                  className="after:absolute after:inset-0 after:rounded-xl"
                >
                  {campaign.seoTitle}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{campaign.seoDescription}</p>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
