'use client';

import { useActionState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
import { EmptyState } from '@/components/shared/empty-state';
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
    <li className="border-border grid gap-3 border-b px-3 py-5 sm:px-4">
      <div className="grid gap-1.5">
        <p className="text-base leading-snug font-semibold">{variant.headline}</p>
        <p className="text-muted-foreground max-w-prose text-sm">{variant.description}</p>
        <p className="eyebrow text-foreground pt-1">{variant.cta} →</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={copyValue} label={`the "${variant.headline}" ad variant`} />

        {/* No confirm() - a native modal blocks the page and every event after it. */}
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
          <p className="text-destructive flex items-start gap-2 text-xs">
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
      <EmptyState label="No variants kept" title="Nothing filed yet">
        Keep a draft above and it lands here, grouped by platform and ready to copy into
        the ad manager.
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-8">
      {AD_PLATFORM_VALUES.map((platform) => {
        const forPlatform = variants.filter((variant) => variant.platform === platform);

        if (forPlatform.length === 0) {
          return null;
        }

        return (
          <section key={platform} className="grid gap-3">
            <h3 className="eyebrow border-border flex items-baseline justify-between gap-4 border-b pb-2">
              <span className="text-foreground">{AD_PLATFORMS[platform].label}</span>
              <span className="tabular-nums">
                {forPlatform.length} {forPlatform.length === 1 ? 'variant' : 'variants'}
              </span>
            </h3>

            <ul>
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
