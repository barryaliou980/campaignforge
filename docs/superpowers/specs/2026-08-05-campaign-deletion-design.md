# Campaign deletion — design

Date: 2026-08-05
Branch: `feature/campaign-delete`

## Goal

Let someone delete a saved campaign from its detail page, behind a confirmation
dialog that states exactly what will be lost.

## Scope

In scope:

- A `deleteCampaign` Server Action.
- A confirmation dialog on `/campaigns/[id]`.
- Redirect to `/campaigns` once the row is gone.

Out of scope:

- Unit tests (explicitly excluded by the request).
- A delete control on the `/campaigns` list rows. The list stays a clickable
  index; deletion happens where the full context is on screen.
- Soft delete, undo, or an archive state. The data model has no `deletedAt`
  column and adding one is not warranted here.

## Decisions

**Delete lives on the detail page only.** That page already shows the title, the
source URL and every tracking link, so the decision is made with the campaign in
front of you. Putting the same destructive control on the list would mean two
surfaces to maintain for the same action.

**A confirmation dialog, not a one-click delete.** Tracking links and ad variants
delete in one click because losing one is cheap. A campaign takes its children
with it through the Prisma cascade, so it gets a deliberate second step. Native
`confirm()` is not used — the existing comment in `utm-link-list.tsx` records why
(it blocks the page and every event after it). The shadcn `Dialog` primitive is
already installed and is what `about-dialog.tsx` uses.

**No `src/domain/` function.** Deleting a row is persistence, not business logic;
there is no rule to extract. The only computed value is the sentence naming the
children about to be deleted, which is presentation — a local helper in the
dialog component, mirroring `toAssetSummary` in `campaign-list.tsx`.

**No migration.** `UtmLink.campaignId` and `AdVariant.campaignId` already declare
`onDelete: Cascade`, so a single `db.campaign.delete` removes the children. No
transaction, no schema change, no `prisma generate`.

## Changes

| File | Change |
| --- | --- |
| `src/schemas/campaign.ts` | Add `deleteCampaignSchema` and `DeleteCampaignInput` |
| `src/features/campaigns/state.ts` | Add `DeleteCampaignResult`, `DeleteCampaignState`, `initialDeleteCampaignState` |
| `src/features/campaigns/actions.ts` | Add the `deleteCampaign` Server Action |
| `src/features/campaigns/components/campaign-delete-dialog.tsx` | New client component |
| `src/features/campaigns/components/campaign-detail.tsx` | Add a `Danger zone` section; widen `CampaignDetailData` with `adVariantCount` |
| `src/app/campaigns/[id]/page.tsx` | Select `_count: { select: { adVariants: true } }` |

`utmLinks` is already loaded in full on the detail page, so its count comes from
`campaign.utmLinks.length`. Only the ad variant count needs to be added to the
query.

## Schema

```ts
export const deleteCampaignSchema = z.object({
  id: z.string().min(1, 'The campaign is missing.'),
});
```

Matches `deleteUtmLinkSchema`, minus the `campaignId` field that only a child row
needs.

## Server Action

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
    await db.campaign.delete({ where: { id } });
  } catch (error) {
    console.error('deleteCampaign failed', error);
    return { ok: false, error: 'Could not delete that campaign. Try again in a moment.' };
  }

  revalidatePath(`/campaigns/${id}`);
  revalidatePath('/campaigns');
  redirect('/campaigns');
}
```

**`redirect` sits outside the `try`.** `redirect()` works by throwing a
`NEXT_REDIRECT` error. Inside the `try` block the `catch` would swallow it and
show "Could not delete" after a delete that in fact succeeded. Keeping it after
the block is what makes the success path work at all — this is the one detail
that must not be refactored away.

A delete against a missing id throws `P2025`, which the `catch` turns into the
same user-facing message. That is the correct outcome: the row is gone either
way, and the message stays generic rather than confirming whether an id exists.

## Result type

```ts
/** Success never reaches the client: the action redirects to /campaigns instead. */
export type DeleteCampaignResult = { ok: false; error: string };

export type DeleteCampaignState = DeleteCampaignResult | { ok: false; error: null };

export const initialDeleteCampaignState: DeleteCampaignState = { ok: false, error: null };
```

The other actions in this codebase carry an `{ ok: true; data }` variant. This
one deliberately does not: the navigation replaces the success render, so an
`ok: true` branch would be unreachable code that every consumer still has to
narrow against.

## Component

`CampaignDeleteDialog` is a client component (`'use client'`) taking
`{ campaignId, seoTitle, utmLinkCount, adVariantCount }`.

- Open state held in `useState`; the trigger is a `variant="destructive"` button.
- `useActionState(deleteCampaign, initialDeleteCampaignState)` drives a `<form>`
  inside `DialogContent`, carrying `id` in a hidden input.
- The confirm button is the shared `SubmitButton` with
  `pendingLabel="Deleting…"`, which reads the form's pending state through
  `useFormStatus`.
- `Cancel` is a `DialogClose` placed before the destructive button, so the safe
  option is reached first.

The dialog body names the campaign by its `seoTitle` and states the children in
one sentence, omitting a count that is zero:

- 3 links, 2 ads → "This also deletes 3 tracking links and 2 ad variants."
- 1 link, 0 ads → "This also deletes 1 tracking link."
- 0, 0 → sentence omitted entirely.

Followed by "This cannot be undone."

## States

| State | Treatment |
| --- | --- |
| Idle | `Danger zone` section on the detail page, its copy stating the scope before the button is pressed |
| Confirming | Dialog with the campaign title, the child counts, and the irreversibility line |
| Loading | `SubmitButton` shows a spinner and "Deleting…"; the button is disabled |
| Error | The dialog stays open; the message renders in a `role="status" aria-live="polite"` region inside it |
| Success | Redirect to `/campaigns`; the row is gone from the index |

There is no empty state — the control only exists on a campaign that exists.

## Accessibility

- `DialogTitle` and `DialogDescription` give the dialog its accessible name and
  description; Radix traps focus and returns it to the trigger on close.
- The error region is `aria-live="polite"` and lives inside the dialog, next to
  the action that failed.
- The destructive button carries visible text, not an icon alone.
- Focus rings are left to the shared `Button` variants, unchanged.

## Verification

No unit tests, per the request. Verification is:

1. `npm run lint`
2. `npm run build`
3. Manual pass: delete a campaign that has links and ads, confirm the redirect,
   confirm the row is gone from `/campaigns`, and confirm the old detail URL now
   renders the `not-found` page.
