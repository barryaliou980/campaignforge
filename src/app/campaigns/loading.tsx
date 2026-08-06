export default function CampaignsLoading() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <header className="mb-10 grid gap-3">
        <h1>Campaigns</h1>
        <p className="text-muted-foreground" role="status" aria-live="polite">
          Loading your saved drafts…
        </p>
      </header>

      <div className="grid gap-4" aria-hidden="true">
        {[0, 1, 2].map((index) => (
          <div key={index} className="grid gap-3 rounded-xl border bg-card p-6">
            <div className="h-3 w-32 animate-pulse rounded bg-muted" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-muted" />
          </div>
        ))}
      </div>
    </main>
  );
}
