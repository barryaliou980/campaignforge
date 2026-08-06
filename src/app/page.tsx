import { SeoGeneratorPanel } from '@/features/seo-generator/components/seo-generator-panel';

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <header className="mb-10 grid gap-3">
        <h1>From a page URL to campaign assets</h1>
        <p className="text-muted-foreground">
          Give it the page you want to promote. It reads the page, tells you what it
          offers and who it speaks to, then writes SEO copy sized for what search
          engines actually show.
        </p>
      </header>

      <SeoGeneratorPanel />
    </main>
  );
}
