import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { PageShell } from '@/components/shared/page-shell';
import { CampaignDetail } from '@/features/campaigns/components/campaign-detail';
import { db } from '@/lib/db';

/** Reflects saves and future link creation immediately. */
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: PageProps<'/campaigns/[id]'>): Promise<Metadata> {
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    select: { seoTitle: true, seoDescription: true },
  });

  if (!campaign) {
    return { title: 'Campaign not found - CampaignForge' };
  }

  return {
    title: `${campaign.seoTitle} - CampaignForge`,
    description: campaign.seoDescription,
  };
}

export default async function CampaignDetailPage({ params }: PageProps<'/campaigns/[id]'>) {
  const { id } = await params;

  const campaign = await db.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      url: true,
      description: true,
      targetAudience: true,
      seoTitle: true,
      seoDescription: true,
      createdAt: true,
      updatedAt: true,
      utmLinks: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          baseUrl: true,
          utmSource: true,
          utmMedium: true,
          utmCampaign: true,
          finalUrl: true,
          createdAt: true,
        },
      },
    },
  });

  if (!campaign) {
    notFound();
  }

  return (
    <PageShell>
      <CampaignDetail campaign={campaign} />
    </PageShell>
  );
}
