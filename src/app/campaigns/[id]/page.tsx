import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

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
    return { title: 'Campaign not found — CampaignForge' };
  }

  return {
    title: `${campaign.seoTitle} — CampaignForge`,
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
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <Link
        href="/campaigns"
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All campaigns
      </Link>

      <CampaignDetail campaign={campaign} />
    </main>
  );
}
