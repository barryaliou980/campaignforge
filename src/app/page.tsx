import { PageHeader, PageShell } from '@/components/shared/page-shell';
import { SeoGeneratorPanel } from '@/features/seo-generator/components/seo-generator-panel';

export default function Home() {
  return (
    <PageShell>
      <PageHeader
        eyebrow="Step 01 · Analyse"
        title={<h1 className="uppercase">Campaign copy, measured to fit</h1>}
      >
        <p className="text-muted-foreground max-w-prose text-base sm:text-lg">
          Paste the page you want to promote. CampaignForge reads it, then writes an SEO
          title and meta description against the length search engines actually show -
          and you can see where the cut falls before you save.
        </p>
      </PageHeader>

      <SeoGeneratorPanel />
    </PageShell>
  );
}
