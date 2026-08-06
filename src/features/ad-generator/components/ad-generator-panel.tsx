'use client';

import { useActionState } from 'react';
import { Sparkles, TriangleAlert } from 'lucide-react';

import { EmptyState } from '@/components/shared/empty-state';
import { Section } from '@/components/shared/section';
import { SubmitButton } from '@/components/shared/submit-button';
import { WorkingRail } from '@/components/shared/working-rail';
import { Card, CardContent } from '@/components/ui/card';
import { AD_PLATFORMS, AD_PLATFORM_VALUES, AD_VARIANTS_KEPT } from '@/domain/ad-copy';

import { generateAdVariants } from '../actions';
import { initialGenerateAdVariantsState } from '../state';
import { AdDraftCarousel } from './ad-draft-carousel';

interface AdGeneratorPanelProps {
  campaignId: string;
  /** The page the ads point at, so each draft can be previewed in place. */
  campaignUrl: string;
}

export function AdGeneratorPanel({ campaignId, campaignUrl }: AdGeneratorPanelProps) {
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
    <div className="grid gap-10 sm:gap-14">
      <Section label="Platform" id="ad-platform-heading">
        <Card>
          <form action={formAction}>
            <CardContent className="grid gap-5">
              <input type="hidden" name="campaignId" value={campaignId} />

              <fieldset className="grid gap-3">
                <legend className="eyebrow mb-3">Where these ads will run</legend>

                {/*
                  The budgets are printed on the switch: on this product you pick a
                  platform by the room it gives you.
                */}
                <div className="grid gap-3 sm:grid-cols-2">
                  {AD_PLATFORM_VALUES.map((platform, position) => {
                    const spec = AD_PLATFORMS[platform];

                    return (
                      <label
                        key={platform}
                        className="border-border hover:border-foreground/40 has-[:checked]:border-foreground has-[:checked]:bg-foreground has-[:checked]:text-background has-[:focus-visible]:outline-ring grid cursor-pointer gap-2 border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
                      >
                        <input
                          type="radio"
                          name="platform"
                          value={platform}
                          defaultChecked={position === 0}
                          className="sr-only"
                        />

                        <span className="display-narrow text-lg leading-none font-bold">
                          {spec.label}
                        </span>

                        <span className="font-mono text-[0.6875rem] tracking-[0.08em] opacity-75">
                          headline {spec.headline.max} · body {spec.description.max} · cta{' '}
                          {spec.cta.max}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              <div>
                <SubmitButton pendingLabel="Writing…" size="lg">
                  <Sparkles className="size-4 shrink-0" aria-hidden="true" />
                  Write {AD_VARIANTS_KEPT} variants
                </SubmitButton>
              </div>
            </CardContent>
          </form>
        </Card>
      </Section>

      <Section
        label="Drafts"
        id="ad-drafts-heading"
        meta={isPending ? 'writing' : error ? 'failed' : showDrafts ? 'ready' : 'idle'}
      >
        <div role="status" aria-live="polite" className="empty:hidden">
          {!isPending && error ? (
            <div className="border-destructive/40 bg-destructive/5 text-destructive flex items-start gap-3 border p-4 text-sm">
              <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
              <div className="grid gap-1">
                <p className="eyebrow text-destructive">Generation failed</p>
                <p>{error}</p>
              </div>
            </div>
          ) : null}

          {showDrafts && shortfall ? (
            <p className="text-warning font-mono text-xs tracking-[0.06em] uppercase">
              {result.variants.length} of {AD_VARIANTS_KEPT} fit the limits - the rest were
              discarded. Run it again for more choices.
            </p>
          ) : null}

          {showDrafts && !shortfall ? (
            <p className="text-valid font-mono text-xs tracking-[0.06em] uppercase">
              {AD_VARIANTS_KEPT} variants ready - edit any of them before you keep it.
            </p>
          ) : null}
        </div>

        {isPending ? (
          <WorkingRail
            label="Writing ad copy"
            note="Drafting more variants than you asked for, then dropping every one that busts a limit."
          />
        ) : null}

        {showDrafts ? (
          /*
            The key stays on the carousel. Remounting the subtree on every
            generation is what returns the carousel to its first variant, with
            no effect syncing an index against a changing array.
          */
          <AdDraftCarousel
            key={result.generatedAt}
            drafts={result.variants}
            platform={result.platform}
            campaignId={campaignId}
            campaignUrl={campaignUrl}
          />
        ) : null}

        {showEmptyState ? (
          <EmptyState label="No drafts" title="Nothing written yet">
            Pick a platform above and run it. You get {AD_VARIANTS_KEPT} variants, each one
            already inside that platform&apos;s character limits.
          </EmptyState>
        ) : null}
      </Section>
    </div>
  );
}
