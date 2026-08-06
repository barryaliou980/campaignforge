'use client';

import { useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { AdPlatform, AdVariantDraft } from '@/domain/ad-copy';
import { cn } from '@/lib/utils';

import { AdVariantDraftCard } from './ad-variant-draft-card';

interface AdDraftCarouselProps {
  drafts: AdVariantDraft[];
  platform: AdPlatform;
  campaignId: string;
  campaignUrl: string;
}

/** Two digits, so the counter reads as a fixed-width pair rather than "1 / 5". */
function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * The drafts, one at a time. Generating five variants is generating five things
 * to compare, and a vertical stack of five tall editable cards makes comparing
 * them a scrolling exercise.
 */
export function AdDraftCarousel({
  drafts,
  platform,
  campaignId,
  campaignUrl,
}: AdDraftCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  const isFirst = activeIndex === 0;
  const isLast = activeIndex === drafts.length - 1;

  function goPrevious() {
    setActiveIndex((current) => Math.max(0, current - 1));
  }

  function goNext() {
    setActiveIndex((current) => Math.min(drafts.length - 1, current + 1));
  }

  /*
    The cards are full of text fields, where the arrow keys belong to the caret.
    Handing those events to the carousel instead would make editing a headline
    impossible, so anything originating in a field is left alone.
  */
  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const tagName = (event.target as HTMLElement).tagName;

    if (tagName === 'INPUT' || tagName === 'TEXTAREA') return;

    if (event.key === 'ArrowLeft' && !isFirst) {
      event.preventDefault();
      goPrevious();
    }

    if (event.key === 'ArrowRight' && !isLast) {
      event.preventDefault();
      goNext();
    }
  }

  return (
    <div
      onKeyDown={handleKeyDown}
      aria-roledescription="carousel"
      aria-label="Ad variant drafts"
      className="grid gap-5"
    >
      {/*
        One draft needs no navigation. A "01 / 01" counter flanked by two arrows
        that can never fire is chrome pretending to be a control.
      */}
      {drafts.length > 1 ? (
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:justify-between border-b border-border/80 pb-4 text-center">
          <div className="flex items-center justify-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={goPrevious}
              disabled={isFirst}
              aria-label="Previous variant"
              className="min-h-[44px] min-w-[44px] shrink-0"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Button>

            <span className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-muted/80 px-4 py-2 text-xs font-mono font-semibold tabular-nums text-foreground">
              <span>Variant {pad(activeIndex + 1)}</span>
              <span className="text-muted-foreground font-normal">of</span>
              <span>{pad(drafts.length)}</span>
            </span>

            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={goNext}
              disabled={isLast}
              aria-label="Next variant"
              className="min-h-[44px] min-w-[44px] shrink-0"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </Button>
          </div>

          {/* Quick jump variant indicator pills centered on mobile */}
          <div className="flex items-center justify-center flex-wrap gap-1.5 py-1">
            {drafts.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  'flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-xs font-mono font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  idx === activeIndex
                    ? 'bg-primary text-primary-foreground font-bold shadow-xs scale-105'
                    : 'bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
                aria-label={`Jump to variant ${idx + 1}`}
                aria-current={idx === activeIndex ? 'true' : undefined}
              >
                {pad(idx + 1)}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {/*
        Announces the move. It has to be said out loud here because the inactive
        slides are display:none and therefore silent to a screen reader.
      */}
      <div role="status" aria-live="polite" className="sr-only">
        Variant {activeIndex + 1} of {drafts.length}
      </div>

      {/*
        Every card is rendered and stays mounted. AdVariantDraftCard seeds its
        useState from the `draft` prop, so unmounting the inactive ones would
        throw away whatever the user typed and any "Kept" confirmation with it.
        Only the wrapper's visibility changes.

        The wrapper deliberately carries no other display class: Tailwind's
        `hidden` is a plain `display: none`, and a `grid` or `block` alongside it
        would win by source order and reveal every card at once.
      */}
      {drafts.map((draft, index) => (
        <div
          key={index}
          className={index === activeIndex ? undefined : 'hidden'}
          aria-roledescription="slide"
          aria-label={`${index + 1} of ${drafts.length}`}
        >
          <AdVariantDraftCard
            draft={draft}
            platform={platform}
            campaignId={campaignId}
            campaignUrl={campaignUrl}
            index={index}
          />
        </div>
      ))}
    </div>
  );
}
