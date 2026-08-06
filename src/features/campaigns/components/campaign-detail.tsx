import { Link2 } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

export interface CampaignUtmLink {
  id: string;
  baseUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  finalUrl: string;
  createdAt: Date;
}

export interface CampaignDetailData {
  id: string;
  keyword: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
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

export function CampaignDetail({ campaign }: CampaignDetailProps) {
  return (
    <div className="grid gap-10">
      <header className="grid gap-3">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span className="font-mono text-xs">{campaign.keyword}</span>
          <span aria-hidden="true">·</span>
          <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
            saved {formatDate.format(campaign.createdAt)}
          </time>
        </p>
        <h1>{campaign.seoTitle}</h1>
      </header>

      <section aria-labelledby="seo-assets-heading" className="grid gap-4">
        <h2 id="seo-assets-heading" className="sr-only">
          SEO assets
        </h2>

        <Card>
          <CardHeader>
            <CardDescription>SEO title</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <p className="text-sm">{campaign.seoTitle}</p>
            <CharacterMeter
              id="detail-title-meter"
              value={campaign.seoTitle}
              range={SEO_TITLE_RANGE}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Meta description</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            <p className="text-sm">{campaign.seoDescription}</p>
            <CharacterMeter
              id="detail-description-meter"
              value={campaign.seoDescription}
              range={SEO_DESCRIPTION_RANGE}
            />
          </CardContent>
        </Card>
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

        {campaign.utmLinks.length === 0 ? (
          <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-8 text-center">
            <Link2 className="size-5 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-medium">No tracking links yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              UTM links built for this campaign will be listed here.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3">
            {campaign.utmLinks.map((link) => (
              <li
                key={link.id}
                className="grid gap-1 rounded-lg border bg-card p-4 text-sm"
              >
                <p className="break-all font-mono text-xs">{link.finalUrl}</p>
                <p className="text-xs text-muted-foreground">
                  {link.utmSource} · {link.utmMedium} · {link.utmCampaign}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
