'use client';

import { useActionState, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { AdPreview } from '@/components/shared/ad-preview';
import { CharacterMeter } from '@/components/shared/character-meter';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AD_PLATFORMS, type AdPlatform, type AdVariantDraft } from '@/domain/ad-copy';

import { saveAdVariant } from '../actions';
import { initialSaveAdVariantState } from '../state';

interface AdVariantDraftCardProps {
  draft: AdVariantDraft;
  platform: AdPlatform;
  campaignId: string;
  campaignUrl: string;
  /** Keeps every field id unique across the cards on screen. */
  index: number;
}

/**
 * One generated variant, editable before it is kept. The meters are bound to the
 * platform the drafts were generated for, not to whatever the selector currently
 * shows.
 */
export function AdVariantDraftCard({
  draft,
  platform,
  campaignId,
  campaignUrl,
  index,
}: AdVariantDraftCardProps) {
  const [headline, setHeadline] = useState(draft.headline);
  const [description, setDescription] = useState(draft.description);
  const [cta, setCta] = useState(draft.cta);
  const [state, formAction] = useActionState(saveAdVariant, initialSaveAdVariantState);

  const spec = AD_PLATFORMS[platform];
  const error = state.ok ? null : state.error;
  const saved = state.ok;

  const headlineId = `variant-${index}-headline`;
  const descriptionId = `variant-${index}-description`;
  const ctaId = `variant-${index}-cta`;

  return (
    <Card className="border border-border shadow-xs">
      <CardHeader className="flex flex-row items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div className="flex items-center gap-2">
          <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary/10 font-mono text-xs font-bold text-primary">
            {String(index + 1).padStart(2, '0')}
          </span>
          <span className="font-semibold text-sm">Variant {index + 1}</span>
        </div>
        <span className="inline-flex items-center rounded-md bg-secondary px-2.5 py-1 font-mono text-xs font-medium text-secondary-foreground">
          {spec.label}
        </span>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="campaignId" value={campaignId} />
        <input type="hidden" name="platform" value={platform} />

        <CardContent className="grid gap-6 pt-6">
          <AdPreview
            platform={platform}
            url={campaignUrl}
            headline={headline}
            description={description}
            cta={cta}
          />

          <div className="grid gap-2.5">
            <Label htmlFor={headlineId} className="text-sm font-semibold">
              Headline
            </Label>
            <Input
              id={headlineId}
              name="headline"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              aria-describedby={`${headlineId}-meter`}
            />
            <CharacterMeter id={`${headlineId}-meter`} value={headline} range={spec.headline} />
          </div>

          <div className="grid gap-2.5">
            <Label htmlFor={descriptionId} className="text-sm font-semibold">
              Description
            </Label>
            <Textarea
              id={descriptionId}
              name="description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              aria-describedby={`${descriptionId}-meter`}
            />
            <CharacterMeter
              id={`${descriptionId}-meter`}
              value={description}
              range={spec.description}
            />
          </div>

          <div className="grid gap-2.5">
            <Label htmlFor={ctaId} className="text-sm font-semibold">
              Call to action (CTA)
            </Label>
            <Input
              id={ctaId}
              name="cta"
              value={cta}
              onChange={(event) => setCta(event.target.value)}
              aria-describedby={`${ctaId}-meter`}
            />
            <CharacterMeter id={`${ctaId}-meter`} value={cta} range={spec.cta} />
          </div>
        </CardContent>

        <CardFooter className="mt-4 flex-col items-stretch gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton
            pendingLabel="Saving variant…"
            variant={saved ? 'outline' : 'default'}
            className="min-h-[44px]"
          >
            {saved ? 'Saved (Save again)' : 'Keep this variant'}
          </SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="text-destructive flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {saved ? (
              <p className="text-valid flex items-center gap-2 text-sm font-medium">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Variant saved — listed below.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
