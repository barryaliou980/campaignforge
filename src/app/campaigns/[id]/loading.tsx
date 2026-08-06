import { BackLink } from '@/components/shared/back-link';
import { PageHeader, PageShell } from '@/components/shared/page-shell';
import { Section } from '@/components/shared/section';

export default function CampaignDetailLoading() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Step 02 · Campaign"
        back={<BackLink href="/campaigns">All campaigns</BackLink>}
        title={
          <div
            className="bg-muted h-9 w-3/4 animate-pulse rounded-full"
            role="status"
            aria-label="Loading campaign"
          />
        }
      >
        <div className="bg-muted/60 h-3 w-1/2 animate-pulse rounded-full" aria-hidden="true" />
      </PageHeader>

      <Section label="Campaign copy" id="campaign-copy-heading" meta="loading">
        <div className="border-border bg-card grid animate-pulse gap-4 border p-5 sm:p-7">
          <div className="bg-muted h-3 w-24 rounded-full" />
          <div className="bg-muted/60 h-24 w-full rounded" />
          <div className="bg-muted h-3 w-24 rounded-full" />
          <div className="bg-muted/60 h-11 w-full rounded" />
        </div>
      </Section>
    </PageShell>
  );
}
