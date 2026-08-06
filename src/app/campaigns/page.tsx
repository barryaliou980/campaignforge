import type { Metadata } from 'next';

import { CampaignList } from '@/features/campaigns/components/campaign-list';
import { db } from '@/lib/db';

export const metadata: Metadata = {
  title: 'Campaigns — CampaignForge',
  description: 'Every SEO draft you saved, newest first.',
};

/** User-generated and edited from the same session, so never serve a cached list. */
export const dynamic = 'force-dynamic';

export default async function CampaignsPage() {
  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      keyword: true,
      seoTitle: true,
      seoDescription: true,
      createdAt: true,
      _count: { select: { utmLinks: true } },
    },
  });

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <header className="mb-10 grid gap-3">
        <h1>Campaigns</h1>
        <p className="text-muted-foreground">
          {campaigns.length === 0
            ? 'Saved drafts land here, newest first.'
            : `${campaigns.length} saved ${campaigns.length === 1 ? 'draft' : 'drafts'}, newest first.`}
        </p>
      </header>

      <CampaignList campaigns={campaigns} />
    </main>
  );
}
