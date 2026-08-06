import type { Metadata } from 'next';

import { PageHeader, PageShell } from '@/components/shared/page-shell';
import { Section } from '@/components/shared/section';
import { CampaignList } from '@/features/campaigns/components/campaign-list';
import { db } from '@/lib/db';

export const metadata: Metadata = {
  title: 'Campaigns - CampaignForge',
  description: 'Every SEO draft you saved, newest first.',
};

/** User-generated and edited from the same session, so never serve a cached list. */
export const dynamic = 'force-dynamic';

export default async function CampaignsPage() {
  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      url: true,
      seoTitle: true,
      seoDescription: true,
      createdAt: true,
      _count: { select: { utmLinks: true, adVariants: true } },
    },
  });

  return (
    <PageShell>
      <PageHeader eyebrow="Saved work" title={<h1 className="uppercase">Campaigns</h1>}>
        <p className="text-muted-foreground max-w-prose">
          Every draft you saved, newest first. Open one to edit its copy, build tracking
          links, or write ad variants from it.
        </p>
      </PageHeader>

      <Section
        label="Index"
        id="campaign-index-heading"
        meta={
          campaigns.length === 0
            ? 'empty'
            : `${campaigns.length} ${campaigns.length === 1 ? 'entry' : 'entries'}`
        }
      >
        <CampaignList campaigns={campaigns} />
      </Section>
    </PageShell>
  );
}
