import { ArrowLeft } from 'lucide-react';

export default function CampaignDetailLoading() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <div className="mb-8 flex items-center gap-1.5 text-sm text-muted-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All campaigns
      </div>

      <div className="grid gap-6 animate-pulse" role="status" aria-label="Loading campaign details">
        <div className="grid gap-3 rounded-xl border bg-card p-6">
          <div className="h-4 w-1/3 rounded bg-muted" />
          <div className="h-6 w-3/4 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted/60" />
          <div className="h-4 w-5/6 rounded bg-muted/60" />
        </div>

        <div className="grid gap-3 rounded-xl border bg-card p-6">
          <div className="h-5 w-1/4 rounded bg-muted" />
          <div className="h-10 w-full rounded bg-muted/50" />
        </div>
      </div>
    </main>
  );
}
