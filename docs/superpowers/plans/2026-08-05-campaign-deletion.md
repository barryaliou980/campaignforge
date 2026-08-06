# Campaign Deletion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let someone delete a saved campaign from its detail page, behind a confirmation dialog that names exactly what will be lost, then land back on `/campaigns`.

**Architecture:** Four thin layers, matching the existing `deleteUtmLink` / `deleteAdVariant` feature slices exactly: a Zod schema in `src/schemas/`, a result type in the feature's `state.ts`, a `'use server'` action in the feature's `actions.ts`, and one client component that owns the dialog. Prisma's `onDelete: Cascade` already removes the child rows, so a single `db.campaign.delete` is the whole write. No `src/domain/` function — deleting a row is persistence, not business logic.

**Tech Stack:** Next.js 16 (App Router), TypeScript strict, Prisma 7 + PostgreSQL, Zod, React `useActionState` / `useFormStatus`, shadcn/ui `Dialog`, Tailwind CSS, lucide-react icons.

## Global Constraints

Copied verbatim from `CLAUDE.md` and the spec. Every task's requirements implicitly include this section.

- **Never commit.** `CLAUDE.md`: "chaque tache sur une branche a part et ne jamais commit je le ferai apres". Work happens on branch `feature/campaign-delete`, already created and checked out. No task in this plan ends in `git commit`.
- **No unit tests.** Explicitly excluded by the request. Verification is `npm run typecheck`, `npm run lint`, `npm run build`, then a manual browser pass. Do not add files under `tests/`.
- Mutations go through Server Actions only. Do NOT create a REST route for this.
- No `any`. Explicit types on exported function signatures.
- Filenames in kebab-case, React components in PascalCase, variables and functions in camelCase.
- Server Components by default; `'use client'` only where state or interactivity is required.
- Server Actions start with `'use server'`, validate with Zod first, wrap logic in try/catch, and return a typed result. Never throw raw errors to the client or expose a stack trace.
- Every async flow needs loading, error, success and empty states. `aria-live="polite"` on error regions. Every input has a linked label.
- Do NOT edit `src/components/ui/` by hand — it is generated.
- No schema change, no migration, no `prisma generate` for a schema edit. `UtmLink.campaignId` and `AdVariant.campaignId` already declare `onDelete: Cascade`.
- Copy in the UI is English, matching the rest of the product.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `src/schemas/campaign.ts` (modify) | Add `deleteCampaignSchema` — validates the one field the form submits |
| `src/features/campaigns/state.ts` (modify) | Add the delete result/state types and the pristine initial state |
| `src/features/campaigns/actions.ts` (modify) | Add `deleteCampaign` — validate, delete, revalidate, redirect |
| `src/features/campaigns/components/campaign-delete-dialog.tsx` (create) | Owns the trigger, the confirmation dialog, the form and the error region |
| `src/features/campaigns/components/campaign-detail.tsx` (modify) | Adds a `Danger zone` section; widens `CampaignDetailData` with `adVariantCount` |
| `src/app/campaigns/[id]/page.tsx` (modify) | Selects the ad variant count and passes it through |

Task order follows the dependency chain bottom-up: schema → types → action → component → wiring. Tasks 1–3 are grouped because none of them is independently observable — a schema with no consumer and a result type with no producer are not something a reviewer can accept or reject on their own. Task 2 is the first independently reviewable deliverable, Task 3 puts it on screen, Task 4 verifies the whole thing.

---

### Task 1: Server-side delete (schema, types, action)

**Files:**
- Modify: `src/schemas/campaign.ts` (append at end of file, after `UpdateCampaignInput`)
- Modify: `src/features/campaigns/state.ts` (append at end of file)
- Modify: `src/features/campaigns/actions.ts` (add imports at top, append action at end)

**Interfaces:**
- Consumes: `db` from `@/lib/db`, `revalidatePath` from `next/cache`, `redirect` from `next/navigation`.
- Produces:
  - `deleteCampaignSchema: z.ZodType` and `DeleteCampaignInput` from `@/schemas/campaign`
  - `DeleteCampaignResult = { ok: false; error: string }` from `./state`
  - `DeleteCampaignState = DeleteCampaignResult | { ok: false; error: null }` from `./state`
  - `initialDeleteCampaignState: DeleteCampaignState` from `./state`
  - `deleteCampaign(previousState: DeleteCampaignState, formData: FormData): Promise<DeleteCampaignResult>` from `@/features/campaigns/actions` — Task 4 passes this straight to `useActionState`.

- [ ] **Step 1: Add the schema**

Append to `src/schemas/campaign.ts`. No `campaignId` field — unlike `deleteUtmLinkSchema`, a campaign is not a child row and has no parent to revalidate.

```ts
/** What the delete dialog submits. The id is the whole payload. */
export const deleteCampaignSchema = z.object({
  id: z.string().min(1, 'The campaign is missing.'),
});

export type DeleteCampaignInput = z.infer<typeof deleteCampaignSchema>;
```

- [ ] **Step 2: Add the result types**

Append to `src/features/campaigns/state.ts`. Note this type has no `{ ok: true }` variant, unlike every other action in this codebase. That is deliberate — read the comment.

```ts
/**
 * No `ok: true` variant, unlike the other actions here: `deleteCampaign` ends in
 * a `redirect`, so a success never renders on the client. An `ok: true` branch
 * would be unreachable code that every consumer still has to narrow against.
 */
export type DeleteCampaignResult = { ok: false; error: string };

export type DeleteCampaignState = DeleteCampaignResult | { ok: false; error: null };

export const initialDeleteCampaignState: DeleteCampaignState = { ok: false, error: null };
```

- [ ] **Step 3: Add the action's imports**

In `src/features/campaigns/actions.ts`, add the `redirect` import below the existing `revalidatePath` import, and extend the two existing import statements. The result is:

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/lib/db';
import {
  deleteCampaignSchema,
  saveCampaignSchema,
  updateCampaignSchema,
} from '@/schemas/campaign';

import type {
  DeleteCampaignResult,
  DeleteCampaignState,
  SaveCampaignResult,
  SaveCampaignState,
  UpdateCampaignResult,
  UpdateCampaignState,
} from './state';
```

- [ ] **Step 4: Add the action**

Append to `src/features/campaigns/actions.ts`. The placement of `redirect` is the one thing in this plan that must not be "tidied up" into the `try` block — the comment explains why.

```ts
export async function deleteCampaign(
  _previousState: DeleteCampaignState,
  formData: FormData,
): Promise<DeleteCampaignResult> {
  const parsed = deleteCampaignSchema.safeParse({ id: formData.get('id') });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id } = parsed.data;

  try {
    // The Prisma cascade takes the utmLinks and adVariants with it, so this one
    // delete is the whole write. A missing id throws P2025 and lands in the
    // catch, which is right: the row is gone either way, and the message stays
    // generic rather than confirming whether an id exists.
    await db.campaign.delete({ where: { id } });
  } catch (error) {
    console.error('deleteCampaign failed', error);
    return { ok: false, error: 'Could not delete that campaign. Try again in a moment.' };
  }

  revalidatePath(`/campaigns/${id}`);
  revalidatePath('/campaigns');

  /*
    Outside the try/catch on purpose. `redirect` works by throwing a NEXT_REDIRECT
    error; inside the block above, the catch would swallow it and show "Could not
    delete" after a delete that in fact succeeded.
  */
  redirect('/campaigns');
}
```

- [ ] **Step 5: Verify it compiles**

Run: `npm run typecheck`
Expected: exits 0, no output. In particular no error on the function's return type — `redirect()` returns `never`, which satisfies `Promise<DeleteCampaignResult>` even though no `return` follows it.

- [ ] **Step 6: Verify it lints**

Run: `npm run lint`
Expected: exits 0, no errors.

Do NOT commit. See Global Constraints.

---

### Task 2: The confirmation dialog component

**Files:**
- Create: `src/features/campaigns/components/campaign-delete-dialog.tsx`

**Interfaces:**
- Consumes: `deleteCampaign` and `initialDeleteCampaignState` from Task 1; `Dialog`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogFooter`, `DialogHeader`, `DialogTitle`, `DialogTrigger` from `@/components/ui/dialog`; `Button` from `@/components/ui/button`; `SubmitButton` from `@/components/shared/submit-button`.
- Produces: `CampaignDeleteDialog(props: CampaignDeleteDialogProps)` where

```ts
interface CampaignDeleteDialogProps {
  campaignId: string;
  seoTitle: string;
  utmLinkCount: number;
  adVariantCount: number;
}
```

  Task 3 renders this component with exactly those four props.

- [ ] **Step 1: Write the component**

Create `src/features/campaigns/components/campaign-delete-dialog.tsx` with this full content.

Three things to get right, all of them already decided:
1. `state.error` is read directly, not through `state.ok ? null : state.error`. Every variant of `DeleteCampaignState` has `ok: false`, so the ternary would be dead code; the union types `state.error` as `string | null` on its own.
2. The dialog is *not* closed on submit. A failed delete has to stay on screen to show its message; a successful one is replaced by the redirect.
3. `Cancel` comes before the destructive button in the DOM, so the safe option is reached first by keyboard.

```tsx
'use client';

import { useActionState, useState } from 'react';
import { Trash2, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

import { deleteCampaign } from '../actions';
import { initialDeleteCampaignState } from '../state';

interface CampaignDeleteDialogProps {
  campaignId: string;
  seoTitle: string;
  utmLinkCount: number;
  adVariantCount: number;
}

/**
 * Names what the cascade will take with the campaign. A count of zero is left
 * out rather than printed as "0 links" - the sentence should only ever list
 * things that actually exist. Returns null when there is nothing to warn about.
 */
function toCascadeWarning(utmLinkCount: number, adVariantCount: number): string | null {
  const parts: string[] = [];

  if (utmLinkCount > 0) {
    parts.push(`${utmLinkCount} tracking ${utmLinkCount === 1 ? 'link' : 'links'}`);
  }

  if (adVariantCount > 0) {
    parts.push(`${adVariantCount} ad ${adVariantCount === 1 ? 'variant' : 'variants'}`);
  }

  return parts.length === 0 ? null : `This also deletes ${parts.join(' and ')}.`;
}

/**
 * The one destructive control in the product, so it asks first. A campaign takes
 * its tracking links and ad variants down with it, which is more than a visitor
 * can be expected to hold in mind at the moment they reach for the button.
 */
export function CampaignDeleteDialog({
  campaignId,
  seoTitle,
  utmLinkCount,
  adVariantCount,
}: CampaignDeleteDialogProps) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(deleteCampaign, initialDeleteCampaignState);

  const cascadeWarning = toCascadeWarning(utmLinkCount, adVariantCount);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 aria-hidden="true" />
          Delete campaign
        </Button>
      </DialogTrigger>

      <DialogContent className="gap-5 p-5 sm:max-w-[30rem] sm:gap-6 sm:p-7">
        <DialogHeader className="gap-3">
          <p className="eyebrow">Delete campaign</p>

          {/* The primitive sets `font-heading`, which outranks the base `h1, h2`
              rule and would drop the title back into the body face. */}
          <DialogTitle className="font-display text-[1.5rem] leading-[1.05] font-extrabold uppercase sm:text-[1.75rem]">
            {seoTitle}
          </DialogTitle>

          <DialogDescription className="text-foreground text-base">
            {cascadeWarning ? `${cascadeWarning} ` : ''}This cannot be undone.
          </DialogDescription>
        </DialogHeader>

        {/*
          The dialog is deliberately not closed on submit. A failed delete has to
          stay on screen to announce itself next to the button that failed; a
          successful one is replaced by the redirect to /campaigns.
        */}
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="id" value={campaignId} />

          <div role="status" aria-live="polite" className="empty:hidden">
            {state.error ? (
              <p className="text-destructive flex items-start gap-2 text-sm">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {state.error}
              </p>
            ) : null}
          </div>

          {/* The primitive's negative margins are hard-coded to a 16px padding.
              They have to be restated to match the padding set above, or the
              footer bar stops reaching the edges of the sheet. */}
          <DialogFooter className="-mx-5 -mb-5 p-5 sm:-mx-7 sm:-mb-7 sm:p-7">
            {/* Cancel first in the DOM, so the safe way out is reached first. */}
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>

            <SubmitButton variant="destructive" pendingLabel="Deleting…">
              <Trash2 aria-hidden="true" />
              Delete campaign
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npm run typecheck`
Expected: exits 0. If it reports that `state.error` does not exist, Task 1 Step 2 was not applied — `DeleteCampaignState` must be the union that carries `error: string | null`.

- [ ] **Step 3: Verify it lints**

Run: `npm run lint`
Expected: exits 0. The component is not rendered yet, so an unused-export warning is not expected — but if the config flags it, leave it; Task 3 wires it up.

Do NOT commit. See Global Constraints.

---

### Task 3: Put the Danger zone on the detail page

**Files:**
- Modify: `src/features/campaigns/components/campaign-detail.tsx`
- Modify: `src/app/campaigns/[id]/page.tsx:33-57` (the `db.campaign.findUnique` select block)

**Interfaces:**
- Consumes: `CampaignDeleteDialog` from Task 2.
- Produces: `CampaignDetailData` gains one required field, `adVariantCount: number`. The page is its only caller.

- [ ] **Step 1: Select the ad variant count on the page**

In `src/app/campaigns/[id]/page.tsx`, add `_count` to the existing `select` object, directly after the `utmLinks` block and before the closing brace. `utmLinks` is already fetched in full, so only the ad variants need counting.

```ts
      _count: {
        select: { adVariants: true },
      },
```

- [ ] **Step 2: Pass the count to the component**

Still in `src/app/campaigns/[id]/page.tsx`, change the render so the shape the component expects is what it receives. Replace:

```tsx
  return (
    <PageShell>
      <CampaignDetail campaign={campaign} />
    </PageShell>
  );
```

with:

```tsx
  const { _count, ...campaignFields } = campaign;

  return (
    <PageShell>
      <CampaignDetail
        campaign={{ ...campaignFields, adVariantCount: _count.adVariants }}
      />
    </PageShell>
  );
```

- [ ] **Step 3: Widen the component's data type**

In `src/features/campaigns/components/campaign-detail.tsx`, add the field to `CampaignDetailData`, after `utmLinks`:

```ts
  utmLinks: CampaignUtmLink[];
  adVariantCount: number;
```

- [ ] **Step 4: Import the dialog**

In the same file, add to the local imports, keeping them alphabetical:

```ts
import { CampaignDeleteDialog } from './campaign-delete-dialog';
import { CampaignEditForm } from './campaign-edit-form';
```

- [ ] **Step 5: Add the Danger zone section**

In the same file, add a third `Section` inside the `<div className="grid gap-10 sm:gap-14">`, after the closing tag of the `Tracking links` section and before the closing `</div>`:

```tsx
        {/*
          Last on the page and behind its own label, so the destructive control
          is somewhere you arrive deliberately rather than something you pass on
          the way to the tracking links.
        */}
        <Section label="Danger zone" id="danger-zone-heading">
          <p className="text-muted-foreground max-w-prose text-sm">
            Deleting this campaign also removes its tracking links and its ad variants.
            This cannot be undone.
          </p>

          <div>
            <CampaignDeleteDialog
              campaignId={campaign.id}
              seoTitle={campaign.seoTitle}
              utmLinkCount={campaign.utmLinks.length}
              adVariantCount={campaign.adVariantCount}
            />
          </div>
        </Section>
```

The `<div>` wrapper is not decorative: `Section` lays its children out on a `grid`, and a bare button would stretch to the full column width.

- [ ] **Step 6: Verify it compiles**

Run: `npm run typecheck`
Expected: exits 0. A "Property 'adVariantCount' is missing" error means Step 2 was skipped.

- [ ] **Step 7: Verify it lints**

Run: `npm run lint`
Expected: exits 0.

Do NOT commit. See Global Constraints.

---

### Task 4: Full verification

**Files:** none — this task only runs things.

**Interfaces:**
- Consumes: the finished feature from Tasks 1–3.
- Produces: nothing. It is the gate before handing the branch back.

- [ ] **Step 1: Typecheck**

Run: `npm run typecheck`
Expected: exits 0.

- [ ] **Step 2: Lint**

Run: `npm run lint`
Expected: exits 0.

- [ ] **Step 3: Production build**

Run: `npm run build`
Expected: exits 0. This is the step that catches a `'use client'` boundary mistake — importing a Server Action into a client component is fine, but importing anything server-only into `campaign-delete-dialog.tsx` would fail here rather than at typecheck.

- [ ] **Step 4: Confirm the existing suite still passes**

Run: `npm test`
Expected: the suite passes at the same count as before this branch. No new test files were added, and nothing in `src/domain/` or `src/schemas/` was changed in a way the existing tests cover — a failure here means an existing export was broken, not that a new test is missing.

- [ ] **Step 5: Report for manual review**

Do not commit. Report to the user:
- The commands run and their outcomes.
- That the manual pass is theirs to run: `npm run dev`, open a campaign that has both tracking links and ad variants, press `Delete campaign`, check the dialog names the right counts, confirm, and check that it lands on `/campaigns` with the row gone and that revisiting the old `/campaigns/<id>` URL renders the not-found page.

---

## Self-Review

**1. Spec coverage**

| Spec requirement | Task |
| --- | --- |
| `deleteCampaignSchema` | Task 1, Step 1 |
| Delete result/state types, no `ok: true` variant | Task 1, Step 2 |
| `deleteCampaign` action, `redirect` outside `try` | Task 1, Steps 3–4 |
| Confirmation dialog, no native `confirm()` | Task 2, Step 1 |
| Child counts in the sentence, zero omitted | Task 2, Step 1 (`toCascadeWarning`) |
| Loading state via `SubmitButton` | Task 2, Step 1 |
| Error region `role="status" aria-live="polite"`, dialog stays open | Task 2, Step 1 |
| Cancel before the destructive button | Task 2, Step 1 |
| `Danger zone` section on the detail page | Task 3, Step 5 |
| `_count: { select: { adVariants: true } }` | Task 3, Step 1 |
| No migration, no domain function, no tests | Global Constraints |
| Verification by typecheck / lint / build / manual | Task 4 |

No gaps.

**2. Placeholder scan**

No "TBD", no "add appropriate error handling", no "similar to Task N". Every code step carries the literal code to write.

**3. Type consistency**

- `deleteCampaignSchema` produces `{ id: string }`; the action reads `formData.get('id')` and the form posts `name="id"`. Consistent.
- `DeleteCampaignState` is what `deleteCampaign` takes as its first parameter and what `initialDeleteCampaignState` is typed as — the exact pair `useActionState` requires in Task 2. Consistent.
- `state.error` is used in Task 2 and is `string | null` across both members of the union defined in Task 1. Consistent.
- `CampaignDeleteDialogProps` in Task 2 declares `campaignId`, `seoTitle`, `utmLinkCount`, `adVariantCount`; Task 3 Step 5 passes exactly those four. Consistent.
- `adVariantCount` is the name used in `CampaignDetailData` (Task 3 Step 3), in the page's mapping (Task 3 Step 2) and in the prop (Task 3 Step 5). Consistent.
