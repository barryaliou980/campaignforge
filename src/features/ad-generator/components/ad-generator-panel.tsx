'use client';

import { useActionState } from 'react';
import { LoaderCircle, Megaphone, Sparkles, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { AD_PLATFORMS, AD_PLATFORM_VALUES, AD_VARIANTS_KEPT } from '@/domain/ad-copy';

import { generateAdVariants } from '../actions';
import { initialGenerateAdVariantsState } from '../state';
import { AdVariantDraftCard } from './ad-variant-draft-card';

interface AdGeneratorPanelProps {
  campaignId: string;
}

export function AdGeneratorPanel({ campaignId }: AdGeneratorPanelProps) {
  const [state, formAction, isPending] = useActionState(
    generateAdVariants,
    initialGenerateAdVariantsState,
  );

  const error = state.ok ? null : state.error;
  const result = state.ok ? state.data : null;
  const showDrafts = result !== null && !isPending;
  const showEmptyState = result === null && error === null && !isPending;
  const shortfall = result !== null && result.variants.length < AD_VARIANTS_KEPT;

  return (
    <section className="grid gap-6">
      <form action={formAction} className="grid gap-4">
        <input type="hidden" name="campaignId" value={campaignId} />

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold">Select Ad Platform</legend>

          <div className="flex flex-wrap gap-2.5">
            {AD_PLATFORM_VALUES.map((platform, position) => (
              <label
                key={platform}
                className="flex cursor-pointer min-h-[44px] items-center gap-2.5 rounded-lg border border-border px-4 py-2 text-sm font-medium transition-colors hover:border-primary/50 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:checked]:text-primary focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2"
              >
                <input
                  type="radio"
                  name="platform"
                  value={platform}
                  defaultChecked={position === 0}
                  className="size-4 text-primary focus:ring-ring"
                />
                {AD_PLATFORMS[platform].label}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <SubmitButton pendingLabel="Writing your ad copy…" className="min-h-[44px]">
            <Sparkles className="size-4 shrink-0" aria-hidden="true" />
            Generate {AD_VARIANTS_KEPT} variants
          </SubmitButton>
        </div>
      </form>

      {/* Accessibility Status Region */}
      <div role="status" aria-live="polite" className="empty:hidden">
        {!isPending && error ? (
          <div className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="grid gap-1">
              <p className="font-semibold font-sans">Generation Failed</p>
              <p className="text-destructive/90">{error}</p>
            </div>
          </div>
        ) : null}

        {showDrafts && shortfall ? (
          <p className="text-sm font-medium text-warning">
            {result.variants.length} of {AD_VARIANTS_KEPT} variants fit the limits. Generate again for more choices.
          </p>
        ) : null}

        {showDrafts && !shortfall ? (
          <p className="text-sm font-medium text-valid flex items-center gap-2">
            <span className="size-2 rounded-full bg-valid animate-pulse" aria-hidden="true" />
            {AD_VARIANTS_KEPT} ad copy variants ready — review, edit, or save them below.
          </p>
        ) : null}
      </div>

      {/* Skeleton Loading State during AI Ad Copy Generation */}
      {isPending ? (
        <div className="grid gap-4" aria-busy="true" aria-label="Writing ad copy variations">
          {[0, 1].map((index) => (
            <Card key={index} className="border border-border/80 shadow-xs animate-pulse">
              <CardHeader className="gap-2">
                <div className="flex items-center gap-2 text-sm text-primary font-medium">
                  <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                  <span>Drafting ad copy variant #{index + 1}…</span>
                </div>
                <div className="h-4 w-1/3 rounded bg-muted" />
              </CardHeader>
              <CardContent className="grid gap-4">
                <div className="grid gap-2">
                  <div className="h-3 w-1/5 rounded bg-muted" />
                  <div className="h-9 w-full rounded bg-muted/60" />
                </div>
                <div className="grid gap-2">
                  <div className="h-3 w-1/5 rounded bg-muted" />
                  <div className="h-16 w-full rounded bg-muted/60" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : null}

      {/* Success Cards */}
      {showDrafts ? (
        <div key={result.generatedAt} className="grid gap-4">
          {result.variants.map((draft, index) => (
            <AdVariantDraftCard
              key={index}
              draft={draft}
              platform={result.platform}
              campaignId={campaignId}
              index={index}
            />
          ))}
        </div>
      ) : null}

      {/* Intentional Empty State */}
      {showEmptyState ? (
        <Card className="grid justify-items-center gap-3 rounded-xl border border-dashed border-border p-8 sm:p-12 text-center bg-card/50">
          <div className="flex size-12 items-center justify-center rounded-full bg-muted/80 text-muted-foreground">
            <Megaphone className="size-6 text-primary" aria-hidden="true" />
          </div>
          <p className="text-base font-semibold">No ad copy generated yet</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Select Google Search or Meta Ads above and click Generate. AI will craft high-converting headlines and descriptions strictly constrained to each platform&apos;s character limits.
          </p>
        </Card>
      ) : null}
    </section>
  );
}
