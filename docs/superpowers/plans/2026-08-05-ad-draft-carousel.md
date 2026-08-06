# Ad Draft Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show one generated ad variant at a time, with previous/next controls and arrow-key support, instead of stacking all five drafts vertically.

**Architecture:** One new client component owns an `activeIndex` and a navigation bar. It renders **every** draft card, mounted, and hides the inactive ones with `display: none` — the cards hold local edit state that unmounting would destroy. The existing `AdVariantDraftCard` is not touched, and the panel's existing `key={result.generatedAt}` wrapper resets the index on each generation for free.

**Tech Stack:** Next.js 16 (App Router), TypeScript strict, React client components (`useState`), Tailwind CSS, lucide-react icons, shadcn/ui `Button`.

## Global Constraints

From `CLAUDE.md` and the spec. Every task's requirements implicitly include this section.

- **Never commit.** `CLAUDE.md`: "chaque tache sur une branche a part et ne jamais commit je le ferai apres". Work happens on `feature/ad-draft-carousel`, already created and checked out (stacked on `feature/campaign-delete`). No task ends in `git commit`.
- **No unit tests.** Verification is `npm run typecheck`, `npm run lint`, `npm run build`, then a manual pass. Do not add files under `tests/`.
- No `any`. Explicit types on exported function signatures.
- Filenames in kebab-case, React components in PascalCase, functions in camelCase.
- `'use client'` only where state or interactivity is required.
- Every async flow keeps its loading, error, success and empty states. `aria-live="polite"` on status regions.
- Do NOT edit `src/components/ui/` by hand — it is generated.
- **Do NOT modify `ad-variant-draft-card.tsx`.** Its local state is the thing this feature must preserve; changing it is how this feature breaks.
- Presentation only: no `src/domain/` change, no schema, no Server Action, no migration.
- UI copy is English, matching the rest of the product.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/features/ad-generator/components/ad-draft-carousel.tsx` (create) | Owns `activeIndex`, the navigation bar, the keyboard handler, and the show/hide of each slide |
| `src/features/ad-generator/components/ad-generator-panel.tsx` (modify) | Swaps its stacking `<div>` for the carousel |

Two tasks. Task 1 builds the component in isolation; Task 2 puts it on screen and verifies the whole thing. They are split because a reviewer could accept the component's behaviour and still reject how the panel wires it.

---

### Task 1: The carousel component

**Files:**
- Create: `src/features/ad-generator/components/ad-draft-carousel.tsx`

**Interfaces:**
- Consumes: `AdVariantDraftCard` from `./ad-variant-draft-card`; `Button` from `@/components/ui/button`; `AdPlatform` and `AdVariantDraft` from `@/domain/ad-copy`; `ChevronLeft`, `ChevronRight` from `lucide-react`.
- Produces: `AdDraftCarousel(props: AdDraftCarouselProps)` where

```ts
interface AdDraftCarouselProps {
  drafts: AdVariantDraft[];
  platform: AdPlatform;
  campaignId: string;
  campaignUrl: string;
}
```

  Task 2 renders it with exactly those four props.

- [ ] **Step 1: Write the component**

Create `src/features/ad-generator/components/ad-draft-carousel.tsx` with this full content.

Four things that must not be "tidied up" later, each commented in place:

1. **Every card is rendered and stays mounted.** Only the wrapper's class changes. `AdVariantDraftCard` seeds `useState` from its `draft` prop, so unmounting a card silently discards the user's edits and any "Kept" confirmation.
2. **The wrapper carries `hidden` and nothing else that sets `display`.** Tailwind's `hidden` is a plain `display: none`; a sibling `grid` or `block` class on the same element would win by source order.
3. **The keyboard handler returns early for `INPUT` and `TEXTAREA`.** Without it, arrow keys jump variants instead of moving the caret, and editing a headline becomes impossible.
4. **The bar is omitted entirely when there is one draft**, rather than rendered with two dead arrows.

```tsx
'use client';

import { useState, type KeyboardEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { AdPlatform, AdVariantDraft } from '@/domain/ad-copy';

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
        <div className="border-border flex items-center justify-between gap-4 border-b pb-3">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={goPrevious}
            disabled={isFirst}
            aria-label="Previous variant"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>

          {/*
            `tabular-nums` is not decoration: without it the counter's width
            shifts with the digits and the whole bar jitters on every move.
          */}
          <p className="eyebrow tabular-nums">
            <span className="text-foreground">{pad(activeIndex + 1)}</span> /{' '}
            {pad(drafts.length)}
          </p>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={goNext}
            disabled={isLast}
            aria-label="Next variant"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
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
```

- [ ] **Step 2: Verify it compiles**

Run: `npm run typecheck`
Expected: exits 0.

- [ ] **Step 3: Verify it lints**

Run: `npm run lint`
Expected: exits 0. The component has no consumer yet — Task 2 adds it.

Do NOT commit. See Global Constraints.

---

### Task 2: Wire it into the panel

**Files:**
- Modify: `src/features/ad-generator/components/ad-generator-panel.tsx` (the import block, and the `showDrafts` render at lines 129-142)

**Interfaces:**
- Consumes: `AdDraftCarousel` from Task 1, with props `drafts`, `platform`, `campaignId`, `campaignUrl`.
- Produces: nothing. The panel is the top of this feature.

- [ ] **Step 1: Swap the import**

In `src/features/ad-generator/components/ad-generator-panel.tsx`, replace the `AdVariantDraftCard` import — the panel no longer renders cards directly. Replace:

```ts
import { AdVariantDraftCard } from './ad-variant-draft-card';
```

with:

```ts
import { AdDraftCarousel } from './ad-draft-carousel';
```

- [ ] **Step 2: Replace the stacking block with the carousel**

In the same file, replace this block:

```tsx
        {showDrafts ? (
          <div key={result.generatedAt} className="grid gap-5">
            {result.variants.map((draft, index) => (
              <AdVariantDraftCard
                key={index}
                draft={draft}
                platform={result.platform}
                campaignId={campaignId}
                campaignUrl={campaignUrl}
                index={index}
              />
            ))}
          </div>
        ) : null}
```

with:

```tsx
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
```

The `key={result.generatedAt}` must move onto `AdDraftCarousel` itself. Dropping it would leave `activeIndex` pointing at, say, variant 5 while a fresh generation returned only 3 — a blank panel.

- [ ] **Step 3: Verify it compiles**

Run: `npm run typecheck`
Expected: exits 0. An "AdVariantDraftCard is declared but never read" error means Step 1 was skipped.

- [ ] **Step 4: Verify it lints**

Run: `npm run lint`
Expected: exits 0.

- [ ] **Step 5: Production build**

Run: `npm run build`
Expected: exits 0, all 7 routes generated.

- [ ] **Step 6: Confirm the existing suite is unchanged**

Run: `npm test`
Expected: 203 passing, 4 failing. **Those 4 failures are pre-existing** — they live in `tests/domain/ad-copy.test.ts` and come from commit `3b132a9`, which changed the ad-copy prompt without updating its assertions. They are not caused by this work and are not in scope to fix here. Any *other* failure is a real regression.

- [ ] **Step 7: Report for manual review**

Do not commit. Report the commands run and their outcomes, and hand over the manual pass, which must cover:

1. **The one that matters:** generate variants, edit the headline on variant 02, move to 03, come back to 02 — the edited text must still be there.
2. Arrow keys inside a headline field move the caret; arrow keys outside the fields change variant.
3. `‹` is disabled on 01, `›` is disabled on the last one.
4. Re-running generation returns the carousel to 01.
5. A generation that yields a single variant shows no navigation bar.

---

## Self-Review

**1. Spec coverage**

| Spec requirement | Task |
| --- | --- |
| One draft visible at a time | Task 1, Step 1 (the `hidden` wrapper) |
| All cards stay mounted, edits preserved | Task 1, Step 1 |
| `hidden` with no competing display class | Task 1, Step 1 |
| Previous / next buttons | Task 1, Step 1 |
| Real `disabled` at both bounds | Task 1, Step 1 (`disabled={isFirst}` / `disabled={isLast}`) |
| `NN / NN` counter with `tabular-nums` | Task 1, Step 1 |
| Bar omitted for a single draft | Task 1, Step 1 (`drafts.length > 1`) |
| Arrow keys, with the INPUT/TEXTAREA guard | Task 1, Step 1 (`handleKeyDown`) |
| `aria-roledescription` carousel + slide, `aria-label` per slide | Task 1, Step 1 |
| `aria-live="polite"` position announcement | Task 1, Step 1 |
| `aria-label` on both buttons | Task 1, Step 1 |
| Index resets on regeneration via the existing key | Task 2, Step 2 |
| `ad-variant-draft-card.tsx` untouched | Global Constraints |
| No domain / schema / action / migration change | Global Constraints |
| Verification by typecheck / lint / build / manual | Task 2, Steps 3-7 |

No gaps.

**2. Placeholder scan**

No "TBD", no "handle edge cases", no "similar to Task N". Both code steps carry the literal code.

**3. Type consistency**

- `AdDraftCarouselProps` declares `drafts`, `platform`, `campaignId`, `campaignUrl` (Task 1); Task 2 Step 2 passes exactly those four. Consistent.
- `drafts: AdVariantDraft[]` matches `result.variants`, which the panel already passes as `draft` per item to `AdVariantDraftCard`. Consistent.
- `platform: AdPlatform` matches `result.platform`, which the panel already passes to the card. Consistent.
- `AdVariantDraftCard` is called in Task 1 with `draft`, `platform`, `campaignId`, `campaignUrl`, `index` — the exact five props its existing `AdVariantDraftCardProps` declares. Consistent.
- `pad` is defined and used only inside Task 1's file. Consistent.
