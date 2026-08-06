import { SeoGeneratorPanel } from '@/features/seo-generator/components/seo-generator-panel';

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <header className="mb-10 grid gap-3">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
          CampaignForge
        </p>
        <h1>From a keyword to campaign assets</h1>
        <p className="text-muted-foreground">
          Give it the phrase you want to rank for. It writes the SEO title and meta
          description, sized for what search engines actually show.
        </p>
      </header>

      <SeoGeneratorPanel />
    </main>
  );
}
