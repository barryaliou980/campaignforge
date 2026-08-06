'use client';

import { useActionState, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SerpPreview } from '@/components/shared/serp-preview';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

import { updateCampaign } from '../actions';
import { initialUpdateCampaignState } from '../state';

export interface EditableCampaign {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
}

interface CampaignEditFormProps {
  campaign: EditableCampaign;
}

/** The same four fields as the draft editor, this time writing to an existing row. */
export function CampaignEditForm({ campaign }: CampaignEditFormProps) {
  const [description, setDescription] = useState(campaign.description);
  const [targetAudience, setTargetAudience] = useState(campaign.targetAudience);
  const [seoTitle, setSeoTitle] = useState(campaign.seoTitle);
  const [seoDescription, setSeoDescription] = useState(campaign.seoDescription);
  const [state, formAction] = useActionState(updateCampaign, initialUpdateCampaignState);

  const error = state.ok ? null : state.error;
  const saved = state.ok;

  return (
    <Card>
      <form action={formAction}>
        <input type="hidden" name="id" value={campaign.id} />

        <CardContent className="grid gap-7">
          <SerpPreview url={campaign.url} title={seoTitle} description={seoDescription} />

          <div className="grid gap-2">
            <Label htmlFor="edit-seo-title">SEO title</Label>
            <Input
              id="edit-seo-title"
              name="seoTitle"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              aria-describedby="edit-seo-title-meter"
            />
            <CharacterMeter
              id="edit-seo-title-meter"
              value={seoTitle}
              range={SEO_TITLE_RANGE}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-seo-description">Meta description</Label>
            <Textarea
              id="edit-seo-description"
              name="seoDescription"
              rows={4}
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              aria-describedby="edit-seo-description-meter"
            />
            <CharacterMeter
              id="edit-seo-description-meter"
              value={seoDescription}
              range={SEO_DESCRIPTION_RANGE}
            />
          </div>

          <div className="border-border grid gap-7 border-t pt-7">
            <p className="eyebrow">Brief · feeds the ad writer</p>

            <div className="grid gap-2">
              <Label htmlFor="edit-description">What this page offers</Label>
              <Textarea
                id="edit-description"
                name="description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="edit-target-audience">Target audience</Label>
              <Textarea
                id="edit-target-audience"
                name="targetAudience"
                rows={3}
                value={targetAudience}
                onChange={(event) => setTargetAudience(event.target.value)}
              />
            </div>
          </div>
        </CardContent>

        <CardFooter className="mt-7 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="text-destructive flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {saved ? (
              <p className="text-valid flex items-center gap-2 text-sm">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Changes saved.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
