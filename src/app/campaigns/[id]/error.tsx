'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface CampaignDetailErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CampaignDetailError({ error, reset }: CampaignDetailErrorProps) {
  useEffect(() => {
    // The message itself never reaches the user — only this log and the digest.
    console.error('Campaign detail route failed', error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <div
        role="alert"
        className="grid justify-items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-10 text-center"
      >
        <TriangleAlert className="size-5 text-destructive" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Could not load this campaign</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          The database did not answer. Nothing was changed — this is a read that failed.
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <Button onClick={reset} variant="outline">
            Try again
          </Button>
          <Link
            href="/campaigns"
            className="text-sm font-medium text-primary underline underline-offset-4"
          >
            Back to all campaigns
          </Link>
        </div>
      </div>
    </main>
  );
}
