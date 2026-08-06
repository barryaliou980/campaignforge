# UTM builder — design

**Date:** 2026-08-04
**Branch:** `feature/utm-builder` (cut from `feature/campaign-detail`)
**Status:** approved, ready for implementation planning

## Goal

Give each campaign a guided form that builds and stores UTM tracking links. The
final URL is assembled with encoded parameters, previewed live as the user types,
and copyable in one click. Existing links can be copied or deleted.

This closes the last functional gap between `README.md` and the code: the detail
page currently renders an inert "Tracking links" section with an empty state and
no way to create anything.

## Decisions

| Question | Decision |
|---|---|
| Dirty base URLs | Forgiving. `https://` prefixed when the scheme is missing; non-UTM query params preserved; pre-existing `utm_*` overwritten by the form; fragment preserved and pushed to the end. |
| Form placement | Inline in the "Tracking links" section of `/campaigns/[id]`, always visible, with a live preview. |
| UTM values | `utm_campaign` prefilled with a slug of the campaign keyword (editable). All three values slugified: lowercase, spaces to hyphens. |
| Extra scope | Reject duplicates within a campaign; delete a link. |
| Preview mechanism | The client imports `src/domain/utm.ts` directly. One implementation, no round-trip. |

## Architecture

### New files

```
src/domain/utm.ts                                  pure: slug, URL normalisation, URL building
src/domain/utm.test.ts
src/schemas/utm.ts                                 Zod: createUtmLinkSchema, deleteUtmLinkSchema
src/schemas/utm.test.ts
src/features/utm-builder/state.ts                  result and form-state types
src/features/utm-builder/actions.ts                createUtmLink, deleteUtmLink
src/features/utm-builder/components/utm-link-form.tsx
src/features/utm-builder/components/utm-link-list.tsx
src/components/shared/copy-button.tsx
```

### Modified files

`src/features/campaigns/components/campaign-detail.tsx` — the "Tracking links"
section (currently lines 85-120) swaps its inert markup for `<UtmLinkForm>` plus
`<UtmLinkList>`. Nothing else on the page changes.

The `CampaignUtmLink` interface **moves** from `campaign-detail.tsx` to
`src/features/utm-builder/state.ts` and is re-exported through
`CampaignDetailData`. A component file in the `campaigns` feature should not be
the type source for a component in the `utm-builder` feature; the owning feature
owns the shape, and `campaigns` imports it.

## `src/domain/utm.ts`

Pure by contract: no `next`, no `prisma`, no `react`, no `fetch`. Testable in a
plain Node process, importable from both a Server Action and a client component —
which is what makes the live preview honest.

```ts
export const UTM_VALUE_MAX = 100;
export const BASE_URL_MAX = 2000;

export interface UtmParams {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export type BaseUrlError = 'empty' | 'invalid' | 'unsupported-scheme';
export type BaseUrlResult =
  | { ok: true; url: string }
  | { ok: false; reason: BaseUrlError };

export function slugifyUtmValue(raw: string): string;
export function normalizeBaseUrl(raw: string): BaseUrlResult;
export function buildUtmUrl(baseUrl: string, params: UtmParams): string;
```

### `slugifyUtmValue`

Trim, lowercase, collapse whitespace runs into a single hyphen, drop characters
outside letters / digits / `-` / `_` / `.`, collapse repeated hyphens, trim
leading and trailing hyphens. Returns `''` for input that slugifies to nothing —
callers treat empty as "missing".

Unicode letters are kept (`\p{L}` with the `u` flag), so `été` survives as `été`
and gets percent-encoded at URL-building time rather than being stripped.

`"  Newsletter  Interne "` → `newsletter-interne`

### `normalizeBaseUrl`

1. Trim. Empty → `{ ok: false, reason: 'empty' }`.
2. If the string has no scheme (no match for `/^[a-z][a-z0-9+.-]*:/i`), prefix
   `https://`.
3. `new URL(value)` inside try/catch. Throw → `{ ok: false, reason: 'invalid' }`.
4. Protocol not `http:` or `https:` → `{ ok: false, reason: 'unsupported-scheme' }`.
   This is what keeps `javascript:` and `data:` out of a stored, clickable,
   copyable URL.
5. Otherwise `{ ok: true, url: parsed.toString() }`.

### `buildUtmUrl`

Takes an already-normalised base URL. Parses it, then:

```ts
url.searchParams.set('utm_source', params.utmSource);
url.searchParams.set('utm_medium', params.utmMedium);
url.searchParams.set('utm_campaign', params.utmCampaign);
return url.toString();
```

`url.searchParams` is a `URLSearchParams`, which satisfies the project rule on
building UTM URLs and handles encoding. `set` overwrites a pre-existing key of the
same name while leaving other params alone. `toString()` re-emits the fragment
last on its own.

Since values arrive slugified, no spaces reach the serialiser, so the
`URLSearchParams` space-as-`+` quirk never shows up.

## `src/schemas/utm.ts`

Follows the `saveCampaignSchema` pattern: the schema owns shape and
normalisation, the action owns orchestration.

```ts
export const createUtmLinkSchema = z
  .object({
    campaignId: z.string().min(1),
    baseUrl: z.string().max(BASE_URL_MAX, '...'),
    utmSource: z.string(),
    utmMedium: z.string(),
    utmCampaign: z.string(),
  })
  .transform((raw, ctx) => { /* normalise, ctx.addIssue per field, z.NEVER on failure */ });
```

The transform runs `normalizeBaseUrl` and `slugifyUtmValue`, and reports failures
with `ctx.addIssue({ code: 'custom', path: ['<field>'], message })` so every issue
carries the field it belongs to. `BaseUrlError` maps to messages here, not in the
domain layer — the domain reports *what* is wrong, the schema decides how to say
it to a human.

Rules enforced: base URL required and parseable; each UTM value non-empty after
slugification and at most `UTM_VALUE_MAX` characters.

`deleteUtmLinkSchema` validates `{ id, campaignId }` as non-empty strings.

Output type: `{ campaignId, baseUrl, utmSource, utmMedium, utmCampaign }` with
normalised values. `finalUrl` is **not** produced by the schema — the action calls
`buildUtmUrl`, keeping "validate, call domain, persist" intact.

## `src/features/utm-builder/state.ts`

```ts
export interface CampaignUtmLink {
  id: string;
  baseUrl: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  finalUrl: string;
  createdAt: Date;
}

export type UtmField = 'baseUrl' | 'utmSource' | 'utmMedium' | 'utmCampaign';

export type CreateUtmLinkResult =
  | { ok: true; data: { id: string; finalUrl: string } }
  | { ok: false; error: string; fieldErrors?: Partial<Record<UtmField, string>> };

export type CreateUtmLinkState = CreateUtmLinkResult | { ok: false; error: null };
export const initialCreateUtmLinkState: CreateUtmLinkState = { ok: false, error: null };

export type DeleteUtmLinkResult =
  | { ok: true }
  | { ok: false; error: string };

export type DeleteUtmLinkState = DeleteUtmLinkResult | { ok: false; error: null };
export const initialDeleteUtmLinkState: DeleteUtmLinkState = { ok: false, error: null };
```

`fieldErrors` extends the house `{ ok, error }` contract rather than replacing it:
a four-field form needs per-field messages, and the summary string still exists
for the `aria-live` region.

## `src/features/utm-builder/actions.ts`

### `createUtmLink(previousState, formData)`

1. `createUtmLinkSchema.safeParse` over the five form fields.
2. On failure: `z.flattenError(parsed.error)` → build `fieldErrors` from
   `fieldErrors` entries, take the first message as the summary `error`.
3. `buildUtmUrl(data.baseUrl, data)` → `finalUrl`.
4. Duplicate check: `db.utmLink.findFirst({ where: { campaignId, finalUrl }, select: { id: true } })`.
   Found → `{ ok: false, error: 'This tracking link already exists for this campaign.' }`.
5. `db.utmLink.create`, selecting `id` and `finalUrl`.
6. `revalidatePath(\`/campaigns/${campaignId}\`)` and `revalidatePath('/campaigns')`
   (the list page shows a link count via `_count`).
7. try/catch around the Prisma work: log server-side, return
   `'Could not save the tracking link. Try again in a moment.'`

A forged `campaignId` fails the foreign key and lands in the catch-all with that
same message. Acceptable: the endpoint is not an auth boundary and there is
nothing to leak.

### `deleteUtmLink(previousState, formData)`

Validate, `db.utmLink.delete({ where: { id } })`, revalidate the same two paths,
same try/catch shape. A row already gone (`P2025`) is reported as
`'That link no longer exists.'`

### Known limitation

Duplicate rejection is application-level, not a database constraint. Two exactly
simultaneous submissions could both pass the `findFirst` check. Hardening it means
a migration adding `@@unique([campaignId, finalUrl])` and catching `P2002` —
deliberately out of scope here, since it changes the data model and requires a
reachable database to migrate. Revisit if duplicates ever show up in practice.

## Components

### `src/components/shared/copy-button.tsx` (client)

Reusable, used by both the preview and every saved link.

- `navigator.clipboard.writeText(value)` in try/catch.
- State machine: `idle` → `copied` (reverts after 2s via a cleaned-up timeout) or
  `error` when the clipboard API is unavailable or rejects (insecure context).
- Requires a `label` prop for the accessible name, so a list of links does not
  present a row of indistinguishable "Copy" buttons to a screen reader.
- Status text lives in a `role="status" aria-live="polite"` region.

### `utm-link-form.tsx` (client)

- Props: `campaignId: string`, `defaultUtmCampaign: string`.
- Controlled state for the four fields — the preview needs the live values.
- `useActionState(createUtmLink, initialCreateUtmLinkState)`, `<SubmitButton pendingLabel="Adding…">`.
- Preview: `normalizeBaseUrl` + `slugifyUtmValue` + `buildUtmUrl` on each render.
  While the base URL is not yet valid, show the guidance message for that
  `BaseUrlError` instead of a URL, and disable the preview's copy button.
- Every input has a linked `<Label>`; per-field errors are wired with
  `aria-describedby` and `aria-invalid`.
- On success, reset base URL / source / medium and re-seed `utm_campaign` from
  `defaultUtmCampaign`, tracked by the created link's `id` so the reset fires once
  per creation.
- Footer carries the `aria-live="polite"` region with the error or success message,
  matching `seo-draft-editor.tsx`.

### `utm-link-list.tsx` (client)

- Props: `links: CampaignUtmLink[]` (type from `../state`).
- Keeps the existing empty state markup (dashed border, `Link2` icon) verbatim —
  it is already written and already correct.
- One row per link: the final URL in monospace, the
  `source · medium · campaign` triplet, a `CopyButton`, and a delete form.
- Each row is its own component so it can hold its own `useActionState` for
  `deleteUtmLink` and its own `aria-live` region. No `confirm()` — a native modal
  would block the page.

### `campaign-detail.tsx` (server, modified)

Renders `<UtmLinkForm campaignId={campaign.id} defaultUtmCampaign={slugifyUtmValue(campaign.keyword)} />`
above `<UtmLinkList links={campaign.utmLinks} />`. The slug is computed on the
server from the campaign keyword — a pure call, no I/O.

The page already sets `export const dynamic = 'force-dynamic'` and already orders
`utmLinks` by `createdAt desc`, so new links land at the top with no query change.

## Testing

Vitest, colocated, matching `src/domain/seo.test.ts`.

**`src/domain/utm.test.ts`**

- `slugifyUtmValue`: mixed case, surrounding and inner whitespace, punctuation,
  accented letters preserved, repeated hyphens collapsed, empty and
  whitespace-only input.
- `normalizeBaseUrl`: bare host gets `https://`, already-`https` URL untouched,
  `http` allowed, `ftp:` and `javascript:` rejected as `unsupported-scheme`,
  garbage rejected as `invalid`, empty string rejected as `empty`.
- `buildUtmUrl`: non-UTM param `?ref=nl` preserved, pre-existing `utm_source`
  overwritten, `#offre` fragment kept at the very end, accented value
  percent-encoded, path and port untouched.
- End-to-end case from the design conversation:
  `shop.example.com/promo?ref=nl&utm_source=old#offre` with
  `newsletter` / `email` / `ete` →
  `https://shop.example.com/promo?ref=nl&utm_source=newsletter&utm_medium=email&utm_campaign=ete#offre`

**`src/schemas/utm.test.ts`**

- Happy path returns normalised values.
- One failing case per field, each asserting the issue path so `fieldErrors`
  maps correctly.
- `UTM_VALUE_MAX` and `BASE_URL_MAX` boundaries.
- Whitespace-only UTM value is rejected (slugifies to empty).

No component tests: there is no testing-library setup in the project, and adding
one is a separate decision.

## Out of scope

- `utm_term` and `utm_content` — not in the Prisma model.
- Editing an existing link.
- Any change to `prisma/schema.prisma`.
- The `GET /api/campaigns` route handler and the README/CLAUDE.md doc drift, both
  tracked separately.

## Conventions

- Kebab-case filenames, PascalCase components, camelCase functions, verb-named
  Server Actions.
- No `any`; explicit types on exported signatures.
- Server Components by default; `'use client'` only where state or interactivity
  demands it.
- No commits — the branch stops at "ready to commit".
