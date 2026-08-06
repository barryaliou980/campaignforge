'use client';

import { useEffect } from 'react';
import { TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface CampaignsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CampaignsError({ error, reset }: CampaignsErrorProps) {
  useEffect(() => {
    // The message itself never reaches the user — only this log and the digest.
    console.error('Campaigns route failed', error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <div
        role="alert"
        className="grid justify-items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-10 text-center"
      >
        <TriangleAlert className="size-5 text-destructive" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Could not load your campaigns</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The database did not answer. Your saved drafts are safe — this is a read that
          failed, not a write.
        </p>
        <Button onClick={reset} variant="outline" className="mt-2">
          Try again
        </Button>
      </div>
    </main>
  );
}
