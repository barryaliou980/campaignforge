'use client';

import { useActionState } from 'react';
import { Globe, LoaderCircle, Sparkles, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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

  return (
    <section className="grid gap-6">
      <form action={formAction} className="grid gap-3">
        <Label htmlFor="url" className="text-sm font-semibold">
          Page URL to promote
        </Label>

        <div className="flex flex-col gap-2.5 sm:flex-row">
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
            className="sm:flex-1"
          />
          <SubmitButton pendingLabel="Analysing page…" className="sm:w-auto min-h-[44px]">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            Analyze page
          </SubmitButton>
        </div>

        <p id="url-hint" className="text-xs text-muted-foreground">
          Enter any public URL. CampaignForge reads the content and generates SEO copy in the page&apos;s original language.
        </p>
      </form>

      {/* ARIA Live Status Banner for Accessibility */}
      <div role="status" aria-live="polite" className="empty:hidden">
        {!isPending && error ? (
          <div className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="grid gap-1">
              <p className="font-semibold">Analysis Failed</p>
              <p className="text-destructive/90">{error}</p>
            </div>
          </div>
        ) : null}

        {showDraft ? (
          <p className="text-sm font-medium text-valid flex items-center gap-2">
            <span className="size-2 rounded-full bg-valid animate-pulse" aria-hidden="true" />
            Analysis generated — review and edit your campaign draft below.
          </p>
        ) : null}
      </div>

      {/* Skeleton Loading State during AI analysis */}
      {isPending ? (
        <Card className="border border-border shadow-xs animate-pulse" aria-busy="true" aria-label="Loading page analysis">
          <CardHeader className="gap-2">
            <div className="flex items-center gap-2 text-sm text-primary font-medium">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              <span>Fetching and analyzing web page content…</span>
            </div>
            <div className="h-4 w-2/3 rounded bg-muted" />
          </CardHeader>
          <CardContent className="grid gap-5">
            <div className="grid gap-2">
              <div className="h-3 w-1/4 rounded bg-muted" />
              <div className="h-16 w-full rounded bg-muted/60" />
            </div>
            <div className="grid gap-2">
              <div className="h-3 w-1/4 rounded bg-muted" />
              <div className="h-12 w-full rounded bg-muted/60" />
            </div>
            <div className="grid gap-2">
              <div className="h-3 w-1/4 rounded bg-muted" />
              <div className="h-10 w-full rounded bg-muted/60" />
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Success State */}
      {showDraft && draft ? <CampaignDraftEditor key={draft.generatedAt} draft={draft} /> : null}

      {/* Intentional Empty State */}
      {showEmptyState ? (
        <Card className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card/50">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted/80 text-muted-foreground">
            <Globe className="size-6" aria-hidden="true" />
          </div>
          <CardTitle className="text-base font-semibold">No analysis generated yet</CardTitle>
          <p className="max-w-md text-sm text-muted-foreground">
            Enter a web page link above to automatically analyze its core offering, target audience, and draft search-optimized metadata ready for saving.
          </p>
        </Card>
      ) : null}
    </section>
  );
}
