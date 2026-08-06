'use client';

import { useActionState, useState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

import { deleteCampaign } from '../actions';
import { initialDeleteCampaignState } from '../state';

interface CampaignDeleteDialogProps {
  campaignId: string;
  seoTitle: string;
  utmLinkCount: number;
  adVariantCount: number;
}

/**
 * Names what the cascade will take with the campaign. A count of zero is left
 * out rather than printed as "0 links" - the sentence should only ever list
 * things that actually exist. Returns null when there is nothing to warn about.
 */
function toCascadeWarning(utmLinkCount: number, adVariantCount: number): string | null {
  const parts: string[] = [];

  if (utmLinkCount > 0) {
    parts.push(`${utmLinkCount} tracking ${utmLinkCount === 1 ? 'link' : 'links'}`);
  }

  if (adVariantCount > 0) {
    parts.push(`${adVariantCount} ad ${adVariantCount === 1 ? 'variant' : 'variants'}`);
  }

  return parts.length === 0 ? null : `This also deletes ${parts.join(' and ')}.`;
}

/**
 * The one destructive control in the product, so it asks first. A campaign takes
 * its tracking links and ad variants down with it, which is more than a visitor
 * can be expected to hold in mind at the moment they reach for the button.
 */
export function CampaignDeleteDialog({
  campaignId,
  seoTitle,
  utmLinkCount,
  adVariantCount,
}: CampaignDeleteDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(deleteCampaign, initialDeleteCampaignState);

  const cascadeWarning = toCascadeWarning(utmLinkCount, adVariantCount);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 aria-hidden="true" />
          Delete campaign
        </Button>
      </DialogTrigger>

      <DialogContent className="gap-5 p-5 sm:max-w-[30rem] sm:gap-6 sm:p-7">
        <DialogHeader className="gap-3">
          <p className="eyebrow">Delete campaign</p>

          {/*
            The primitive sets `font-heading`, which outranks the base `h1, h2`
            rule and would drop the title back into the body face. `font-display`
            wins Archivo back.
          */}
          <DialogTitle className="font-display text-[1.5rem] leading-[1.05] font-extrabold uppercase sm:text-[1.75rem]">
            {seoTitle}
          </DialogTitle>

          <DialogDescription className="text-foreground text-base">
            {cascadeWarning ? `${cascadeWarning} ` : ''}This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {/*
          The dialog is deliberately not closed on submit. A failed delete has to
          stay on screen to announce itself next to the button that failed; a
          successful one is replaced by the redirect to /campaigns.
        */}
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="id" value={campaignId} />

          <div role="status" aria-live="polite" className="empty:hidden">
            {state.error ? (
              <p className="text-destructive flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {state.error}
              </p>
            ) : null}
          </div>

          {/* The primitive's negative margins are hard-coded to a 16px padding.
              They have to be restated to match the padding set above, or the
              footer bar stops reaching the edges of the sheet. */}
          <DialogFooter className="-mx-5 -mb-5 p-5 sm:-mx-7 sm:-mb-7 sm:p-7">
            {/* Cancel first in the DOM, so the safe way out is reached first. */}
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>

            <SubmitButton variant="destructive" pendingLabel="Deleting…">
              <Trash2 aria-hidden="true" />
              Delete campaign
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
