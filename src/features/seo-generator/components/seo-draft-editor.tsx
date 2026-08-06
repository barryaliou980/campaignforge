'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SubmitButton } from '@/components/shared/submit-button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';
import { saveCampaign } from '@/features/campaigns/actions';
import { initialSaveCampaignState } from '@/features/campaigns/state';

import type { SeoDraft } from '../state';

interface SeoDraftEditorProps {
  draft: SeoDraft;
}

/**
 * Editable view of a generated draft, plus the save step. Mount it with
 * `key={draft.generatedAt}` so a fresh generation replaces the local edits
 * instead of merging into them.
 */
export function SeoDraftEditor({ draft }: SeoDraftEditorProps) {
  const [seoTitle, setSeoTitle] = useState(draft.seoTitle);
  const [seoDescription, setSeoDescription] = useState(draft.seoDescription);
  const [state, formAction] = useActionState(saveCampaign, initialSaveCampaignState);

  const error = state.ok ? null : state.error;
  const saved = state.ok ? state.data : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Draft for “{draft.keyword}”</CardTitle>
        <CardDescription>
          Edit anything that does not fit your voice. The meters follow what search
          engines actually display — they advise, they never block a save.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="keyword" value={draft.keyword} />

        <CardContent className="grid gap-6">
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
        </CardContent>

        <CardFooter className="mt-6 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Saving…">Save campaign</SubmitButton>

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
                Campaign saved.{' '}
                <Link href="/campaigns" className="font-medium underline underline-offset-4">
                  View all campaigns
                </Link>
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
