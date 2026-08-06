'use client';

import { useActionState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
import { EmptyState } from '@/components/shared/empty-state';
import { Button } from '@/components/ui/button';

import { deleteUtmLink } from '../actions';
import { type CampaignUtmLink, initialDeleteUtmLinkState } from '../state';

interface UtmLinkRowProps {
  link: CampaignUtmLink;
  campaignId: string;
}

/**
 * Its own component so each row can hold its own action state: a failed delete
 * must be announced next to the row it belongs to, not at the top of the list.
 */
function UtmLinkRow({ link, campaignId }: UtmLinkRowProps) {
  const [state, formAction] = useActionState(deleteUtmLink, initialDeleteUtmLinkState);
  const error = state.ok ? null : state.error;
  const description = `${link.utmSource} · ${link.utmMedium} · ${link.utmCampaign}`;

  const tags = [
    { label: 'source', value: link.utmSource },
    { label: 'medium', value: link.utmMedium },
    { label: 'campaign', value: link.utmCampaign },
  ];

  return (
    <li className="border-border grid gap-3 border-b px-3 py-4 sm:px-4">
      <p className="font-mono text-xs leading-relaxed break-all">{link.finalUrl}</p>

      <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        {tags.map((tag) => (
          <div key={tag.label} className="flex items-baseline gap-1.5">
            <dt className="eyebrow">{tag.label}</dt>
            <dd className="font-mono text-xs">{tag.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={link.finalUrl} label={`the ${description} tracking link`} />

        {/* No confirm() - a native modal blocks the page and every event after it. */}
        <form action={formAction}>
          <input type="hidden" name="id" value={link.id} />
          <input type="hidden" name="campaignId" value={campaignId} />
          <Button type="submit" variant="ghost" size="sm">
            <Trash2 aria-hidden="true" />
            Delete
            <span className="sr-only"> the {description} tracking link</span>
          </Button>
        </form>
      </div>

      <div role="status" aria-live="polite" className="empty:hidden">
        {error ? (
          <p className="text-destructive flex items-start gap-2 text-xs">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}

interface UtmLinkListProps {
  links: CampaignUtmLink[];
  campaignId: string;
}

export function UtmLinkList({ links, campaignId }: UtmLinkListProps) {
  if (links.length === 0) {
    return (
      <EmptyState label="No tracking links" title="Nothing tagged yet">
        Fill the builder above and add your first link. Each one is stored with the
        campaign, ready to copy into a newsletter, a post, or an ad.
      </EmptyState>
    );
  }

  return (
    <ul className="border-border border-t">
      {links.map((link) => (
        <UtmLinkRow key={link.id} link={link} campaignId={campaignId} />
      ))}
    </ul>
  );
}
