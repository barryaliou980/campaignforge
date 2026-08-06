import Link from 'next/link';

import { PageShell } from '@/components/shared/page-shell';
import { RouteMessage } from '@/components/shared/route-message';

export default function CampaignNotFound() {
  return (
    <PageShell>
      <RouteMessage
        tone="neutral"
        label="Not found"
        title="No campaign at this address"
        actions={
          <Link href="/campaigns" className="text-sm font-medium underline underline-offset-4">
            Back to all campaigns
          </Link>
        }
      >
        It was deleted, or the link is wrong.
      </RouteMessage>
    </PageShell>
  );
}
