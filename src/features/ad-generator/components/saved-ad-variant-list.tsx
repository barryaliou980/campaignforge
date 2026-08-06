'use client';

import { useActionState } from 'react';
import { Megaphone, Trash2, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
import { Button } from '@/components/ui/button';
import { AD_PLATFORMS, AD_PLATFORM_VALUES } from '@/domain/ad-copy';

import { deleteAdVariant } from '../actions';
import { type CampaignAdVariant, initialDeleteAdVariantState } from '../state';

interface SavedAdVariantRowProps {
  variant: CampaignAdVariant;
  campaignId: string;
}

/**
 * Its own component so each row holds its own action state: a failed delete must
 * be announced next to the row it belongs to, not at the top of the list.
 */
function SavedAdVariantRow({ variant, campaignId }: SavedAdVariantRowProps) {
  const [state, formAction] = useActionState(deleteAdVariant, initialDeleteAdVariantState);
  const error = state.ok ? null : state.error;

  const copyValue = `${variant.headline}\n${variant.description}\n${variant.cta}`;

  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4 text-sm">
      <div className="grid gap-1">
        <p className="font-medium">{variant.headline}</p>
        <p className="text-muted-foreground">{variant.description}</p>
        <p className="text-xs font-medium uppercase tracking-wide">{variant.cta}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={copyValue} label={`the "${variant.headline}" ad variant`} />

        {/* No confirm() — a native modal blocks the page and every event after it. */}
        <form action={formAction}>
          <input type="hidden" name="id" value={variant.id} />
          <input type="hidden" name="campaignId" value={campaignId} />
          <Button type="submit" variant="ghost" size="sm">
            <Trash2 aria-hidden="true" />
            Delete
            <span className="sr-only"> the &quot;{variant.headline}&quot; ad variant</span>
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

interface SavedAdVariantListProps {
  variants: CampaignAdVariant[];
  campaignId: string;
}

export function SavedAdVariantList({ variants, campaignId }: SavedAdVariantListProps) {
  if (variants.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-8 text-center">
        <Megaphone className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">No variants kept yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Keep a variant above and it will be listed here, ready to copy.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      {AD_PLATFORM_VALUES.map((platform) => {
        const forPlatform = variants.filter((variant) => variant.platform === platform);

        if (forPlatform.length === 0) {
          return null;
        }

        return (
          <section key={platform} className="grid gap-3">
            <h3 className="text-sm font-medium text-muted-foreground">
              {AD_PLATFORMS[platform].label} — {forPlatform.length}{' '}
              {forPlatform.length === 1 ? 'variant' : 'variants'}
            </h3>

            <ul className="grid gap-3">
              {forPlatform.map((variant) => (
                <SavedAdVariantRow key={variant.id} variant={variant} campaignId={campaignId} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
