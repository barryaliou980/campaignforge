import { PageHeader, PageShell } from '@/components/shared/page-shell';
import { Section } from '@/components/shared/section';

export default function CampaignsLoading() {
  return (
    <PageShell>
      <PageHeader eyebrow="Saved work" title={<h1 className="uppercase">Campaigns</h1>}>
        <p className="text-muted-foreground max-w-prose" role="status" aria-live="polite">
          Loading your saved drafts…
        </p>
      </PageHeader>

      <Section label="Index" id="campaign-index-heading" meta="loading">
        <ul className="border-border border-t" aria-hidden="true">
          {[0, 1, 2].map((index) => (
            <li
              key={index}
              className="border-border grid animate-pulse gap-2.5 border-b px-3 py-5 sm:px-4"
            >
              <div className="bg-muted h-2.5 w-32 rounded-full" />
              <div className="bg-muted h-4 w-3/4 rounded-full" />
              <div className="bg-muted/60 h-3 w-full rounded-full" />
            </li>
          ))}
        </ul>
      </Section>
    </PageShell>
  );
}
