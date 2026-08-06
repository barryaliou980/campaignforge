'use client';

import { useActionState, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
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
    <Card>
      <form action={formAction}>
        <input type="hidden" name="campaignId" value={campaignId} />
        <input type="hidden" name="platform" value={platform} />

        <CardContent className="grid gap-5">
          <div className="grid gap-2">
            <Label htmlFor={headlineId}>Headline</Label>
            <Input
              id={headlineId}
              name="headline"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              aria-describedby={`${headlineId}-meter`}
            />
            <CharacterMeter id={`${headlineId}-meter`} value={headline} range={spec.headline} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor={descriptionId}>Description</Label>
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

          <div className="grid gap-2">
            <Label htmlFor={ctaId}>Call to action</Label>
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

        <CardFooter className="mt-5 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Keeping…" variant={saved ? 'outline' : 'default'}>
            {saved ? 'Keep again' : 'Keep this variant'}
          </SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {saved ? (
              <p className="flex items-center gap-2 text-sm text-valid">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Kept — it is in the list below.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
