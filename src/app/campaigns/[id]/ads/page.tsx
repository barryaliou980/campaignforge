import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { BackLink } from '@/components/shared/back-link';
import { PageHeader, PageShell } from '@/components/shared/page-shell';
import { Section } from '@/components/shared/section';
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
    return { title: 'Campaign not found - CampaignForge' };
  }

  return {
    title: `Ads for ${campaign.seoTitle} - CampaignForge`,
    description: 'Generate Google Ads and Meta ad variants that fit the character limits.',
  };
}

export default async function CampaignAdsPage({ params }: PageProps<'/campaigns/[id]/ads'>) {
  const { id } = await params;

  const campaign = await db.campaign.findUnique({
    where: { id },
    select: {
      id: true,
      url: true,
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
    <PageShell>
      <PageHeader
        eyebrow="Step 03 · Ads"
        back={<BackLink href={`/campaigns/${campaign.id}`}>Back to campaign</BackLink>}
        title={<h1 className="uppercase">Ad variants</h1>}
      >
        <p className="text-muted-foreground max-w-prose">
          Written from this campaign&apos;s own brief and cut to the platform you pick.
          Anything over a platform&apos;s limit is discarded before it reaches you.
        </p>
        <p className="eyebrow">
          <span className="text-muted-foreground">From </span>
          <span className="text-foreground normal-case">{campaign.seoTitle}</span>
        </p>
      </PageHeader>

      <div className="grid gap-10 sm:gap-14">
        <AdGeneratorPanel campaignId={campaign.id} campaignUrl={campaign.url} />

        <Section
          label="Kept variants"
          id="kept-variants-heading"
          meta={
            variants.length === 0
              ? 'none'
              : `${variants.length} ${variants.length === 1 ? 'variant' : 'variants'}`
          }
        >
          <SavedAdVariantList variants={variants} campaignId={campaign.id} />
        </Section>
      </div>
    </PageShell>
  );
}
