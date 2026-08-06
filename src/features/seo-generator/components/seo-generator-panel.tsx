'use client';

import { useActionState } from 'react';
import { ArrowRight, TriangleAlert } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { Section } from '@/components/shared/section';
import { SubmitButton } from '@/components/shared/submit-button';
import { WorkingRail } from '@/components/shared/working-rail';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CAMPAIGN_URL_MAX } from '@/domain/campaign';

import { analyzeUrl } from '../actions';
import { initialAnalyzeUrlState } from '../state';
import { CampaignDraftEditor } from './campaign-draft-editor';

export function SeoGeneratorPanel() {
  const [state, formAction, isPending] = useActionState(analyzeUrl, initialAnalyzeUrlState);

  const error = state.ok ? null : state.error;
  const draft = state.ok ? state.data : null;
  const showDraft = Boolean(draft) && !isPending;
  const showEmptyState = !draft && !error && !isPending;

  const reading = isPending ? 'reading' : error ? 'failed' : showDraft ? 'ready' : 'idle';

  return (
    <div className="grid gap-10 sm:gap-14">
      <Section label="Source page" id="source-page-heading">
        <Card>
          <form action={formAction}>
            <CardContent className="grid gap-4">
              <Label htmlFor="url">Page URL</Label>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Input
                  id="url"
                  name="url"
                  type="url"
                  inputMode="url"
                  placeholder="https://example.com/product"
                  maxLength={CAMPAIGN_URL_MAX}
                  autoComplete="url"
                  required
                  aria-describedby="url-hint"
                  aria-invalid={error ? true : undefined}
                  className="h-12 min-h-[48px] font-mono text-sm sm:flex-1"
                />
                <SubmitButton pendingLabel="Analysing…" size="lg" className="sm:w-auto">
                  Analyse page
                  <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
                </SubmitButton>
              </div>

              <p id="url-hint" className="text-muted-foreground text-xs">
                Any public page, with the scheme included. The copy comes back in the
                language the page is written in.
              </p>
            </CardContent>
          </form>
        </Card>
      </Section>

      <Section label="Analysis" id="analysis-heading" meta={reading}>
        <div role="status" aria-live="polite" className="empty:hidden">
          {!isPending && error ? (
            <div className="border-destructive/40 bg-destructive/5 text-destructive flex items-start gap-3 border p-4 text-sm">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="grid gap-1">
                <p className="eyebrow text-destructive">Analysis failed</p>
                <p>{error}</p>
              </div>
            </div>
          ) : null}

          {showDraft ? (
            <p className="text-valid font-mono text-xs tracking-[0.06em] uppercase">
              Draft ready - edit anything below before you save.
            </p>
          ) : null}
        </div>

        {isPending ? (
          <WorkingRail
            label="Reading the page"
            note="Fetching the page, then writing the title and description. This takes a few seconds."
          />
        ) : null}

        {showDraft && draft ? (
          <CampaignDraftEditor key={draft.generatedAt} draft={draft} />
        ) : null}

        {showEmptyState ? (
          <EmptyState label="Nothing measured yet" title="No analysis on the bench">
            Paste a URL above. You get back what the page offers, who it speaks to, and an
            SEO title and meta description with the cut-off marked.
          </EmptyState>
        ) : null}
      </Section>
    </div>
  );
}
