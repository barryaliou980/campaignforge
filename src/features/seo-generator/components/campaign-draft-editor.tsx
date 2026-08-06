'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SerpPreview } from '@/components/shared/serp-preview';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';
import { saveCampaign } from '@/features/campaigns/actions';
import { initialSaveCampaignState } from '@/features/campaigns/state';

import type { CampaignAnalysisDraft } from '../state';

interface CampaignDraftEditorProps {
  draft: CampaignAnalysisDraft;
}

/**
 * Editable view of an analysis, plus the save step. Mount it with
 * `key={draft.generatedAt}` so a fresh analysis replaces the local edits
 * instead of merging into them.
 */
export function CampaignDraftEditor({ draft }: CampaignDraftEditorProps) {
  const [description, setDescription] = useState(draft.description);
  const [targetAudience, setTargetAudience] = useState(draft.targetAudience);
  const [seoTitle, setSeoTitle] = useState(draft.seoTitle);
  const [seoDescription, setSeoDescription] = useState(draft.seoDescription);
  const [state, formAction] = useActionState(saveCampaign, initialSaveCampaignState);

  const error = state.ok ? null : state.error;
  const saved = state.ok ? state.data : null;

  return (
    <Card>
      <CardHeader className="gap-2">
        <p className="eyebrow">Analysed page</p>
        <a
          href={draft.url}
          target="_blank"
          rel="noreferrer noopener"
          className="font-mono text-xs break-all underline underline-offset-4"
        >
          {draft.url}
        </a>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="url" value={draft.url} />

        <CardContent className="grid gap-7">
          {/* The payoff first: the limits only mean something once you see the cut. */}
          <SerpPreview url={draft.url} title={seoTitle} description={seoDescription} />

          <div className="grid gap-2">
            <Label htmlFor="seo-title">SEO title</Label>
            <Input
              id="seo-title"
              name="seoTitle"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              aria-describedby="seo-title-meter"
            />
            <CharacterMeter id="seo-title-meter" value={seoTitle} range={SEO_TITLE_RANGE} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="seo-description">Meta description</Label>
            <Textarea
              id="seo-description"
              name="seoDescription"
              rows={4}
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              aria-describedby="seo-description-meter"
            />
            <CharacterMeter
              id="seo-description-meter"
              value={seoDescription}
              range={SEO_DESCRIPTION_RANGE}
            />
          </div>

          {/* Not published anywhere - these two are what the ad writer reads. */}
          <div className="border-border grid gap-7 border-t pt-7">
            <p className="eyebrow">Brief · feeds the ad writer</p>

            <div className="grid gap-2">
              <Label htmlFor="description">What this page offers</Label>
              <Textarea
                id="description"
                name="description"
                rows={3}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="target-audience">Target audience</Label>
              <Textarea
                id="target-audience"
                name="targetAudience"
                rows={3}
                value={targetAudience}
                onChange={(event) => setTargetAudience(event.target.value)}
              />
            </div>
          </div>
        </CardContent>

        <CardFooter className="mt-7 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Saving…">Save campaign</SubmitButton>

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
                Saved.
                <Link
                  href={`/campaigns/${saved.id}`}
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-4"
                >
                  Open it
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
