import Link from 'next/link';
import { Sparkles } from 'lucide-react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface CampaignListItem {
  id: string;
  keyword: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
}

/** Fixed locale so the server render and the client hydration agree. */
const formatDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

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
          Generate a draft from a keyword, edit it, and save it — it will show up here.
        </p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Generate your first campaign
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid gap-4">
      {campaigns.map((campaign) => (
        <li key={campaign.id}>
          <Card>
            <CardHeader>
              <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono text-xs">{campaign.keyword}</span>
                <span aria-hidden="true">·</span>
                <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
                  {formatDate.format(campaign.createdAt)}
                </time>
              </CardDescription>
              <CardTitle className="text-base leading-snug">{campaign.seoTitle}</CardTitle>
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
