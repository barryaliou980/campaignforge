'use client';

import { useActionState } from 'react';
import { Link2, Trash2, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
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

  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4 text-sm">
      <div className="grid gap-1">
        <p className="break-all font-mono text-xs">{link.finalUrl}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={link.finalUrl} label={`the ${description} tracking link`} />

        {/* No confirm() — a native modal blocks the page and every event after it. */}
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
          <p className="flex items-start gap-2 text-xs text-destructive">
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
      <div className="grid justify-items-center gap-2.5 rounded-xl border border-dashed border-border p-8 text-center bg-card/40">
        <div className="flex size-10 items-center justify-center rounded-full bg-muted/80 text-muted-foreground">
          <Link2 className="size-5" aria-hidden="true" />
        </div>
        <p className="text-sm font-semibold">No tracking links created yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Build your first UTM link above to generate tagged tracking URLs for Google, Facebook, Newsletter, or custom channels.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-3">
      {links.map((link) => (
        <UtmLinkRow key={link.id} link={link} campaignId={campaignId} />
      ))}
    </ul>
  );
}
