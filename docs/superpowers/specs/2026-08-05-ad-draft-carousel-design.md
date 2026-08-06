# Ad draft carousel — design

Date: 2026-08-05
Branch: `feature/ad-draft-carousel`, stacked on `feature/campaign-delete`

## Goal

Show one generated ad variant at a time instead of stacking all five, with a
previous/next control to move between them.

## Scope

In scope:

- One draft visible at a time, the rest hidden.
- Previous / next buttons, disabled at the two ends.
- Left and right arrow keys when focus is inside the carousel.
- A `NN / NN` position counter.

Out of scope:

- Touch swipe gestures. The cards contain text inputs, and a horizontal drag
  would fight text selection inside them.
- Wrapping from the last variant back to the first.
- Auto-advancing after "Keep this variant".
- A clickable rail to jump straight to a variant. The counter is enough to stay
  oriented across five items.
- Any change to generation, saving, or the saved-variant list.

## The constraint that shapes the design

`AdVariantDraftCard` holds four pieces of local state: `headline`,
`description` and `cta` (each a `useState` seeded from the generated draft), and
the `useActionState` tracking whether that variant has been kept.

A carousel that renders only the active card would unmount the other four. Edit
variant 02, move to 03, come back — the text is silently reset to what the model
originally wrote, and a "Kept" confirmation disappears. That is data loss with
no warning.

**All cards therefore stay mounted; only visibility changes.**

```tsx
<div className={index === activeIndex ? undefined : 'hidden'}>
```

`display: none` also removes the hidden cards from the accessibility tree and
the tab order, so the four inactive ones are neither announced nor reachable by
keyboard. Each card already owns a separate `<form>`, so nothing crosses between
them on submit.

The wrapper carries no other display class. Tailwind's `hidden` is a plain
`display: none` rule; pairing it with a `grid` or `block` class on the same
element would let the later class win.

## Architecture

| File | Change |
| --- | --- |
| `src/features/ad-generator/components/ad-draft-carousel.tsx` | New. Owns `activeIndex` and the navigation bar |
| `src/features/ad-generator/components/ad-generator-panel.tsx` | Replaces the `<div className="grid gap-5">` that stacks the cards |
| `src/features/ad-generator/components/ad-variant-draft-card.tsx` | Unchanged |

Nothing in `src/domain/`, no schema, no Server Action, no migration. This is
presentation only.

`AdVariantDraftCard` needs no edit: its `index` prop already drives both the
unique field ids and the `01 · Google` label, and both stay correct when only
one card is visible.

## Index reset

The panel already wraps the drafts in `<div key={result.generatedAt}>`. Placing
the carousel under that key makes React discard and rebuild the whole subtree on
every generation, so `activeIndex` returns to 0 on its own. No `useEffect`
syncing an index against a changing array — the existing key does the work.

## Navigation bar

Built from the product's existing typographic system — `eyebrow` labels,
`font-mono` with `tabular-nums`, hairline rules — rather than round dots, which
would read as a foreign component.

```
┌─────────────────────────────────────────┐
│  ‹        01 / 05  DRAFT              › │
└─────────────────────────────────────────┘   ← hairline

        [ active variant card ]
```

`tabular-nums` matters here: without it the counter's width shifts as digits
change and the bar jitters between variants.

**Bounds.** Previous is `disabled` on the first variant, next is `disabled` on
the last. The real `disabled` attribute, not a dimmed style — a merely faded
button still takes focus and still fires, which strands keyboard users on a
control that does nothing.

**Single variant.** Generation can yield fewer than five when drafts bust the
platform limits (`AD_VARIANTS_KEPT` is 5, but the shortfall path already exists
in the panel). With exactly one variant the entire bar is omitted: no `01 / 01`
counter, no two dead arrows.

## Keyboard

`ArrowLeft` and `ArrowRight` move between variants when focus is inside the
carousel — **except when the event comes from a text field**, where the arrows
must move the caret:

```ts
const tag = (event.target as HTMLElement).tagName;
if (tag === 'INPUT' || tag === 'TEXTAREA') return;
```

Without that guard, editing a headline becomes impossible: every attempt to move
the cursor jumps to another variant instead.

## Accessibility

- The container is `aria-roledescription="carousel"` with an `aria-label`; each
  slide wrapper is `aria-roledescription="slide"` with `aria-label="3 of 5"`.
- Hidden cards are `display: none`, so they are out of both the accessibility
  tree and the tab order.
- A `role="status" aria-live="polite"` region announces `Variant 3 of 5` on
  change. This is required precisely because the hidden content is not announced
  — without it a screen reader user gets no feedback that anything moved.
- Both buttons carry `aria-label` (`Previous variant`, `Next variant`). An arrow
  glyph alone has no accessible name.

## States

Unchanged. The carousel replaces only the stacking of cards:

| State | Owner |
| --- | --- |
| Loading | `WorkingRail`, still in the panel |
| Error | Error block, still above the drafts |
| Shortfall | Warning line, still above the drafts |
| Empty | `EmptyState`, still in the panel |
| Success | The carousel, which exists only when there is at least one draft |

The carousel has no empty state of its own.

## Verification

No unit tests, matching the previous task. Verification is:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run build`
4. Manual pass, and the one check that matters most: **edit variant 02, move to
   03, come back, and confirm the edited text is still there.** Also confirm the
   arrow keys move the caret inside a headline field rather than changing
   variant, and that the first and last variants disable the matching arrow.
