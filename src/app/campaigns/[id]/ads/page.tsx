import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

import { isAdPlatform } from '@/domain/ad-copy';
import { AdGeneratorPanel } from '@/features/ad-generator/components/ad-generator-panel';
import { SavedAdVariantList } from '@/features/ad-generator/components/saved-ad-variant-list';
import type { CampaignAdVariant } from '@/features/ad-generator/state';
import { db } from '@/lib/db';

/** Reflects a kept or deleted variant immediately. */
export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: PageProps<'/campaigns/[id]/ads'>): Promise<Metadata> {
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    select: { seoTitle: true },
  });

  if (!campaign) {
    return { title: 'Campaign not found — CampaignForge' };
  }

  return {
    title: `Ads for ${campaign.seoTitle} — CampaignForge`,
    description: 'Generate Google Ads and Meta ad variants that fit the character limits.',
  };
}

export default async function CampaignAdsPage({ params }: PageProps<'/campaigns/[id]/ads'>) {
  const { id } = await params;

  const campaign = await db.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      seoTitle: true,
      adVariants: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          platform: true,
          headline: true,
          description: true,
          cta: true,
          createdAt: true,
        },
      },
    },
  });

  if (!campaign) {
    notFound();
  }

  // `platform` is a plain string column, so it is narrowed here rather than cast.
  // A row with an unrecognised platform is dropped instead of crashing the page.
  const variants: CampaignAdVariant[] = campaign.adVariants.flatMap((variant) =>
    isAdPlatform(variant.platform) ? [{ ...variant, platform: variant.platform }] : [],
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <Link
        href={`/campaigns/${campaign.id}`}
        className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to campaign
      </Link>

      <header className="mb-10 grid gap-3">
        <h1>Ad variants</h1>
        <p className="text-muted-foreground">
          Written from this campaign&apos;s own description and audience, sized for the platform
          you pick: {campaign.seoTitle}
        </p>
      </header>

      <div className="grid gap-10">
        <AdGeneratorPanel campaignId={campaign.id} />

        <section aria-labelledby="kept-variants-heading" className="grid gap-4">
          <h2 id="kept-variants-heading" className="text-lg">
            Kept variants
          </h2>

          <SavedAdVariantList variants={variants} campaignId={campaign.id} />
        </section>
      </div>
    </main>
  );
}
