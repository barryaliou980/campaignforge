'use client';

import { useEffect } from 'react';

import { PageShell } from '@/components/shared/page-shell';
import { RouteMessage } from '@/components/shared/route-message';
import { Button } from '@/components/ui/button';

interface CampaignsErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function CampaignsError({ error, reset }: CampaignsErrorProps) {
  useEffect(() => {
    // The message itself never reaches the user - only this log and the digest.
    console.error('Campaigns route failed', error);
  }, [error]);

  return (
    <PageShell>
      <RouteMessage
        label="Read failed"
        title="Could not load your campaigns"
        actions={
          <Button onClick={reset} variant="outline">
            Try again
          </Button>
        }
      >
        The database did not answer. Your saved drafts are safe - this is a read that
        failed, not a write.
      </RouteMessage>
    </PageShell>
  );
}
