'use client';

import { useEffect } from 'react';
import Link from 'next/link';

import { PageShell } from '@/components/shared/page-shell';
import { RouteMessage } from '@/components/shared/route-message';
import { Button } from '@/components/ui/button';

interface CampaignDetailErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CampaignDetailError({ error, reset }: CampaignDetailErrorProps) {
  useEffect(() => {
    // The message itself never reaches the user - only this log and the digest.
    console.error('Campaign detail route failed', error);
  }, [error]);

  return (
    <PageShell>
      <RouteMessage
        label="Read failed"
        title="Could not load this campaign"
        actions={
          <>
            <Button onClick={reset} variant="outline">
              Try again
            </Button>
            <Link href="/campaigns" className="text-sm font-medium underline underline-offset-4">
              Back to all campaigns
            </Link>
          </>
        }
      >
        The database did not answer. Nothing was changed - this is a read that failed.
      </RouteMessage>
    </PageShell>
  );
}
