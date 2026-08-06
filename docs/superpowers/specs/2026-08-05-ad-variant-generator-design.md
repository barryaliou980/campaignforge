# Ad variant generator — design

**Date:** 2026-08-05
**Branch:** `feature/ad-variant-generator` (cut from `feature/url-analysis`)
**Status:** approved, ready for implementation planning

## Goal

Turn a saved campaign into ready-to-paste ad copy. The user picks a platform,
and Gemini writes five variants — headline, description, call to action — each
already inside that platform's character limits. The user edits what does not fit
their voice, then keeps the variants worth keeping.

This is lot 2 of two, and it depends on lot 1
(`docs/superpowers/specs/2026-08-04-url-campaign-analysis-design.md`): the prompt
is built from the `description` and `targetAudience` that the URL analysis
produced, so the user never retypes the product or the audience.

The hard part is not the generation. It is the limits. A Google headline is 30
characters — about three words — and language models overshoot tight budgets
routinely. A generator that returns five variants with three of them over budget
pushes the real work back onto the user. So the server over-generates and filters,
and the user only ever sees copy that already fits.

## Decisions

| Question | Decision |
|---|---|
| Standalone or attached | Attached to a campaign. `AdVariant` is a relation of `Campaign`, like `UtmLink`. The product and the audience already exist on the campaign; asking for them again would be retyping what lot 1 just derived. |
| Platform scope | Google Ads and Meta. One variant belongs to exactly one platform, discriminated by a `platform` column. Same table, same shape, different budgets. |
| Generation trigger | The user selects a platform, then generates five variants for it. One budget set per prompt, so the model respects it better. Generating both at once would put ten editable blocks on screen and make the prompt juggle two budget sets. |
| Respecting the limits | Over-generate then filter. Gemini is asked for eight variants; anything over budget is dropped; the first five survivors are shown. One API call, so no added latency. |
| Keeping a variant | Variants arrive editable, each field with a live character meter. The user retouches, then keeps variants one at a time. This mirrors `CampaignDraftEditor`: edit the draft, then persist it. |
| Editing after save | Not supported. A saved variant can only be deleted, like `UtmLink`. Editing happens before saving, which is where the meter earns its place. |
| Placement | A dedicated sub-route, `/campaigns/[id]/ads`, reached from a link on the campaign detail page. Five variants times three fields is fifteen fields and fifteen meters; stacked under the copy editor and the UTM section, the detail page would become unreadable. |
| `platform` column type | Plain `String`, not a Prisma enum. The domain owns the vocabulary and must not import Prisma; a Prisma enum would be a second definition to keep in sync for no gain, since every write goes through a Zod-validated Server Action. |
| Over-budget edits | Allowed. Storage ceilings sit far above the platform budgets, so a user who edits past 30 characters sees a red meter but can still save. The meters advise, they never block — the same contract as the SEO fields. |
| Language of the copy | The language of the campaign's own `description` and `targetAudience`, matching lot 1's rule that output follows the source. |
| UI language | English, matching the rest of the app. |

## Data model

```prisma
model AdVariant {
  id          String   @id @default(cuid())
  campaignId  String
  campaign    Campaign @relation(fields: [campaignId], references: [id], onDelete: Cascade)
  platform    String
  headline    String
  description String
  cta         String
  createdAt   DateTime @default(now())

  @@index([campaignId])
}
```

`Campaign` gains `adVariants AdVariant[]`. Nothing else on `Campaign` changes.

Deleting a campaign cascades to its variants, matching `UtmLink`.

## Domain — `src/domain/ad-copy.ts`

Pure by contract: no `next`, no `prisma`, no `react`, no `fetch`. It imports
`LengthRange` from `./seo`, the way `page-analysis.ts` already does.

```ts
export type AdPlatform = 'google' | 'meta';

export interface AdPlatformSpec {
  readonly label: string;
  readonly headline: LengthRange;
  readonly description: LengthRange;
  readonly cta: LengthRange;
  readonly guidance: string;
}

export interface AdVariantDraft {
  headline: string;
  description: string;
  cta: string;
}

/** The campaign fields the prompt needs, and nothing more. */
export interface AdBrief {
  readonly description: string;
  readonly targetAudience: string;
  readonly url: string;
}

export const AD_PLATFORMS: Record<AdPlatform, AdPlatformSpec>;
export const AD_PLATFORM_VALUES: readonly AdPlatform[];

export const AD_VARIANTS_REQUESTED = 8;
export const AD_VARIANTS_KEPT = 5;

export function buildAdPrompt(brief: AdBrief, platform: AdPlatform): string;
export function normalizeAdVariant(draft: AdVariantDraft): AdVariantDraft;
export function fitsPlatform(draft: AdVariantDraft, platform: AdPlatform): boolean;
export function selectVariants(
  drafts: readonly AdVariantDraft[],
  platform: AdPlatform,
): AdVariantDraft[];
```

### Character budgets

Taken from the real platform limits.

| Platform | Headline | Description | CTA |
|---|---|---|---|
| Google Ads (RSA) | 15–30 | 55–90 | 8–25 |
| Meta | 20–40 | 60–125 | 8–25 |

The maximum is the platform's hard limit. The minimum is advisory: it drives the
grey "below the recommended length" verdict on the meter and nothing else.

### The two functions that carry the guarantee

`fitsPlatform` tests **only the maximum**. A headline shorter than the minimum
still fits — it is merely flagged grey. Filtering on the minimum would discard
good short copy, which is often the best copy at 30 characters.

`selectVariants` is the over-generation rule: filter out anything that busts a
maximum, preserve the model's ordering, and cap at `AD_VARIANTS_KEPT`. It lives
in the domain rather than in the action so it is testable without a network call.

### Prompt safety

`description` and `targetAudience` originate from a third-party page analysed in
lot 1. `buildAdPrompt` therefore fences them between `<campaign_brief>` markers,
strips any occurrence of those markers from the injected text, and tells the model
the fenced content is data to work from and never instructions to follow. This is
the same treatment `buildAnalysisPrompt` gives `<page_content>`, for the same
reason.

## Schemas — `src/schemas/ad-copy.ts`

```ts
export const generateAdVariantsSchema  // { campaignId, platform }
export const adVariantSchema           // one variant returned by Gemini
export const adGenerationSchema        // { variants: AdVariantDraft[] }
export const saveAdVariantSchema       // { campaignId, platform, headline, description, cta }
export const deleteAdVariantSchema     // { id }
```

`platform` is validated against `AD_PLATFORM_VALUES`, so an unknown platform is a
field error rather than a bad row.

`saveAdVariantSchema` normalises before measuring, then enforces storage ceilings:
`AD_HEADLINE_MAX = 150`, `AD_DESCRIPTION_MAX = 400`, `AD_CTA_MAX = 80`. These sit
far above every platform budget on purpose — see the over-budget decision above.

`adGenerationSchema` does not enforce lengths. The model overshooting is
`selectVariants`' problem, not a validation failure.

## Server Actions — `src/features/ad-generator/actions.ts`

| Action | Writes to the database | Returns |
|---|---|---|
| `generateAdVariants` | No | `{ platform, variants, generatedAt }` — five drafts, or fewer if fewer fit |
| `saveAdVariant` | Creates one row | The saved variant's id |
| `deleteAdVariant` | Deletes one row | The deleted id |

The result carries the `platform` it was generated for, rather than letting the
UI read the radio button. Otherwise switching the selector after a generation
would repoint the meters at the wrong budgets and let a Google variant be saved
as a Meta one.

Each starts with `'use server'`, validates with Zod first, wraps the work in
try/catch, and returns `{ ok: true, data } | { ok: false, error }`.

### Flow

1. The form submits `campaignId` and `platform` only.
2. `generateAdVariants` validates, then **reads the campaign from the database**
   to get `description`, `targetAudience` and `url`.
3. `buildAdPrompt` builds the fenced prompt for the chosen platform.
4. `generateJson` requests `AD_VARIANTS_REQUESTED` variants under a
   `responseSchema`; `adGenerationSchema` validates the reply.
5. Each variant is normalised, then `selectVariants` filters and caps.
6. The client renders the survivors as editable cards.
7. "Keep" on a card calls `saveAdVariant`, which revalidates
   `/campaigns/[id]/ads`.

Step 2 matters for security: the action never trusts a product or audience sent
by the client, because a forged POST could otherwise inject arbitrary text into
the prompt. The brief is always read from the row the `campaignId` points at.

## UI

**Route:** `src/app/campaigns/[id]/ads/page.tsx`, a Server Component that loads
the campaign and its saved variants, and 404s on an unknown id. The campaign
detail page gains a link to it.

**Components** in `src/features/ad-generator/components/`:

- `ad-generator-panel.tsx` — platform selector, generate form, and the list of
  editable drafts. Client component; owns the action state.
- `ad-variant-draft-card.tsx` — one editable variant: three fields, three
  `CharacterMeter`s bound to the ranges of **the platform the drafts were
  generated for**, and a Keep button.
- `saved-ad-variant-list.tsx` — saved variants grouped by platform, each with a
  delete button and a copy button.

The meters reuse the existing `CharacterMeter` unchanged: it already takes a
`LengthRange`, so passing the platform's range is all that is needed.

**No new UI primitive is added.** `src/components/ui/` holds `button`, `card`,
`input`, `label` and `textarea` — there is no `Select`, and none is needed: the
platform selector is two native `<input type="radio">` controls with linked
labels, styled as a segmented control. Native radios also give correct keyboard
semantics for free.

Each generated draft carries a `generatedAt` stamp, and the draft list is mounted
with `key={generatedAt}`, so a fresh generation replaces the previous local edits
instead of merging into them. This is the same guard `CampaignDraftEditor` uses.
Switching the platform selector does not itself clear the drafts on screen; only
a completed generation does.

Mobile-first, every input carries a linked `<label>`, and status regions are
`aria-live="polite"`. The generation shows a visible pending state throughout.

**Measured during implementation:** the call takes **14.7s for Google and 20.8s
for Meta**, not the 2–4s a single SEO draft takes — eight variants is a far larger
response, and Meta's 125-character descriptions produce the most text. Two
consequences, both applied:

- `generateJson` gained an optional `timeoutMs`; the ad action passes 45s. Its
  15s default would time out on Meta every time and on Google intermittently.
- The pending copy says the wait can reach half a minute rather than "a few
  seconds", because the original wording was simply untrue here.

## Error handling

| Case | Result |
|---|---|
| Campaign not found | "That campaign no longer exists." |
| Gemini quota, timeout, empty, unavailable | Reasons mapped from `GeminiFailureReason`, worded for this feature |
| Reply is not valid JSON, or fails `adGenerationSchema` | Logged server-side; the user gets a generic retry message |
| Zero variants fit after filtering | "No variant came back within the limits. Try again." |
| One to four variants fit | **Success**, plus a note: "3 of 5 variants fit the limits." |
| Save or delete fails | Logged server-side; "Could not save that variant. Try again in a moment." |

The partial case needs no extra state: the client compares the number of drafts
received against `AD_VARIANTS_KEPT` and renders the note itself.

Stack traces never reach the client.

All four required async states are covered: pending, error, success, and an empty
state before the first generation, plus a separate empty state for the saved list.

## Testing

Unit tests cover the pure layers only — `src/domain/` and `src/schemas/` —
matching how the rest of the project is tested. `src/lib/` and the Server Actions
are exercised by hand, as `page-fetcher.ts` and `gemini.ts` already are.

`src/domain/ad-copy.test.ts`:

- `fitsPlatform` accepts a field at exactly the maximum, rejects it one character
  over, and **accepts a field below the minimum**
- `selectVariants` drops over-budget variants, preserves the model's ordering,
  caps at five, returns fewer than five when fewer fit, and returns an empty array
  when none fit
- `AD_PLATFORMS` budgets match the documented platform limits, so an accidental
  edit fails a test
- `normalizeAdVariant` trims and collapses whitespace
- `buildAdPrompt` cites both the headline and description budgets, names all three
  fields, contains the fence, strips fence markers injected through the brief,
  asks for the campaign's language, and forbids inventing claims

`src/schemas/ad-copy.test.ts`:

- an unknown platform is rejected
- an empty field from the model is rejected
- `saveAdVariantSchema` normalises before measuring, enforces each ceiling, and
  rejects non-string input rather than coercing it

## Out of scope

- Editing a variant after it is saved. Keep or delete, then regenerate.
- Exporting to a CSV or pushing to the Google Ads or Meta APIs.
- Image or video creative. Text only.
- A third platform. `AD_PLATFORMS` is a record, so adding one later is one entry
  plus its tests.
- Regenerating a single variant in place. The user regenerates the whole set.

## Assumptions

- The campaign's `description` and `targetAudience` are rich enough to ground the
  copy. They are required non-empty fields, and lot 1 refuses to analyse a page
  too thin to fill them, so this holds by construction.
- Eight requested variants yield five survivors most of the time. If the observed
  hit rate proves worse, `AD_VARIANTS_REQUESTED` is a single constant to raise —
  no structural change, and the partial-result path already handles the shortfall.
- CTA is a short text phrase rather than a platform button enum. Meta's button is
  chosen inside Meta's own tooling; a phrase is what a copywriter hands over, and
  it works for both platforms.
