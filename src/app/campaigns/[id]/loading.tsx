export default function CampaignDetailLoading() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <p className="sr-only" role="status" aria-live="polite">
        Loading this campaign…
      </p>

      <div className="grid gap-10" aria-hidden="true">
        <div className="grid gap-3">
          <div className="h-3 w-40 animate-pulse rounded bg-muted" />
          <div className="h-8 w-3/4 animate-pulse rounded bg-muted" />
        </div>

        <div className="grid gap-4">
          {[0, 1].map((index) => (
            <div key={index} className="grid gap-3 rounded-xl border bg-card p-6">
              <div className="h-3 w-24 animate-pulse rounded bg-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-muted" />
              <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
