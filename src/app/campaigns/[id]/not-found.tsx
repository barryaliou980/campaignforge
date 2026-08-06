import Link from 'next/link';
import { SearchX } from 'lucide-react';

export default function CampaignNotFound() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <div className="grid justify-items-center gap-3 rounded-lg border border-dashed p-10 text-center">
        <SearchX className="size-5 text-muted-foreground" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Campaign not found</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          It may have been deleted, or the link is wrong.
        </p>
        <Link
          href="/campaigns"
          className="mt-1 text-sm font-medium text-primary underline underline-offset-4"
        >
          Back to all campaigns
        </Link>
      </div>
    </main>
  );
}
