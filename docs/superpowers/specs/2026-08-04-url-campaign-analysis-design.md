# URL-driven campaign analysis — design

**Date:** 2026-08-04
**Branch:** `feature/url-analysis` (to cut from `feature/utm-builder`)
**Status:** approved, ready for implementation planning

## Goal

Replace the keyword input with a page URL. The server fetches that page, extracts
its readable content, and asks Gemini for four things: what the page offers, who
it is aimed at, an SEO title, and a meta description. All four are editable
before saving and remain editable afterwards on the campaign detail page.

Today a campaign starts from a bare keyword, which forces the user to supply the
context and gives the model nothing to ground its copy in. Starting from the real
page removes both problems.

This is lot 1 of two. Lot 2 — Google Ads / Meta ad variants generated from this
analysis and saved to the database — gets its own spec and branch, and depends on
`description` and `targetAudience` existing.

## Decisions

| Question | Decision |
|---|---|
| How the AI reads the URL | Server-side fetch plus extraction. The extraction is a pure function in `src/domain/`, testable without network. Gemini's `urlContext` tool is not used: it conflicts with strict `responseSchema` output and leaves nothing testable. |
| Fate of `keyword` | Dropped. `Campaign` gains `url`, `description`, `targetAudience`, `updatedAt`. Nothing is kept "just in case". |
| Shape of the analysis | Two free-text fields. `description` is 1–3 sentences on what the page offers; `targetAudience` is a paragraph on who it is for and why. Plain `String` columns, plain textareas, and directly reusable as prompt context in lot 2. |
| Editing after save | Inline on `/campaigns/[id]`. No extra route, no dialog primitive. The source URL is read-only — it is the key the analysis was derived from. |
| Unreadable page | Hard failure with a specific message. Inventing a business description from a domain name produces credible, wrong text, which is worse than an error. No degraded mode, no manual paste fallback. |
| Feature folder | `src/features/seo-generator/` keeps its name. It still produces the SEO assets; the URL analysis is its input step. |
| UI language | English, matching the rest of the app. |

## Data model

```prisma
model Campaign {
  id             String    @id @default(cuid())
  url            String
  description    String
  targetAudience String
  seoTitle       String
  seoDescription String
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  utmLinks       UtmLink[]
}
```

`UtmLink` is unchanged.

The migration drops `keyword` and adds three `NOT NULL` columns with no default,
so it cannot apply to a non-empty table. **Accepted assumption: existing campaign
rows are test data and are discarded.** `npx prisma migrate dev` recreates the
schema, followed by `npx prisma generate`.

## Flow

```
URL submitted
  → normalizeUrl        domain, pure   scheme + SSRF guard
  → fetchPageHtml       lib, I/O       timeout, content-type, size cap
  → extractPageContent  domain, pure   title, meta, h1–h3, visible text
  → hasEnoughContent    domain, pure   otherwise hard failure
  → buildAnalysisPrompt domain, pure
  → generateJson        lib            strict JSON, four fields
  → editable draft → saveCampaign → detail page → updateCampaign
```

## Architecture

### New files

```
src/domain/page-analysis.ts                         pure: URL normalisation, extraction, prompt
src/domain/page-analysis.test.ts
src/lib/page-fetcher.ts                             I/O: fetchPageHtml, PageFetchError
src/schemas/seo.test.ts                             analyzeUrlSchema, pageAnalysisSchema
src/features/campaigns/components/campaign-edit-form.tsx
```

### Modified files

```
prisma/schema.prisma                                url, description, targetAudience, updatedAt; keyword dropped
src/domain/campaign.ts                              normalizeCampaignDraft over the new fields; length constants renamed
src/domain/seo.ts                                   KEYWORD_RANGE removed; ranges and verdicts unchanged
src/schemas/seo.ts                                  analyzeUrlSchema, pageAnalysisSchema
src/schemas/campaign.ts                             saveCampaignSchema, updateCampaignSchema
src/features/seo-generator/state.ts                 draft carries four fields plus url
src/features/seo-generator/actions.ts               generateSeo → analyzeUrl
src/features/seo-generator/components/seo-generator-panel.tsx
src/features/seo-generator/components/seo-draft-editor.tsx
src/features/campaigns/actions.ts                   saveCampaign updated, updateCampaign added
src/features/campaigns/state.ts                     update form state
src/features/campaigns/components/campaign-detail.tsx
src/features/campaigns/components/campaign-list.tsx
src/features/utm-builder/components/utm-link-form.tsx   baseUrl prefilled from campaign.url
src/app/campaigns/[id]/page.tsx                     select the new fields
```

### `src/domain/page-analysis.ts`

Pure by contract: no `next`, no `prisma`, no `react`, no `fetch`, no dependency
added to `package.json`.

| Export | Contract |
|---|---|
| `normalizeUrl(raw: string): string \| null` | Trims, prefixes `https://` when the scheme is missing, returns the canonical URL — or `null` for anything that is not a public `http`/`https` address. Returns `null` rather than throwing so the Zod schema can turn it into a normal field error. |
| `extractPageContent(html: string): PageExtract` | Strips `<script>`, `<style>`, `<noscript>`, `<nav>`, `<footer>`; returns `{ title, metaDescription, headings, text }` with `text` collapsed and truncated to 6000 characters. |
| `hasEnoughContent(extract: PageExtract): boolean` | True when `title` is non-empty **and** `text` holds at least 200 characters. |
| `buildAnalysisPrompt(extract: PageExtract, url: string): string` | Replaces `buildSeoPrompt`. Asks for the four fields, restates the SERP budgets from `seo.ts`, and pins the output language to the page's language. |
| `deriveUtmCampaignSlug(url: string): string` | Slug from host plus path, for the default `utm_campaign` value. |

HTML is cleaned with regular expressions rather than a DOM parser. At this scope
that is accurate enough, keeps the function pure, and avoids a new dependency.

`seo.ts` keeps `SEO_TITLE_RANGE`, `SEO_DESCRIPTION_RANGE`, `countCharacters` and
`getLengthVerdict` untouched. `KEYWORD_RANGE` and `normalizeKeyword` go away with
the keyword.

### `src/lib/page-fetcher.ts`

Mirrors `lib/gemini.ts`.

```ts
export type PageFetchReason =
  | 'invalid-url' | 'not-found' | 'unreachable' | 'timeout' | 'not-html';

export class PageFetchError extends Error {
  readonly reason: PageFetchReason;
}

export async function fetchPageHtml(url: string): Promise<string>;
```

`too-thin` is deliberately **not** a fetch reason: the thinness check runs on the
extracted content, after the fetch succeeded. `analyzeUrl` owns the union of the
three failure vocabularies:

```ts
type AnalyzeFailureReason = PageFetchReason | 'too-thin' | GeminiFailureReason;
```

`invalid-url` stays in `PageFetchReason` as a defensive re-check inside the
fetcher; on the normal path the Zod schema rejects a bad URL first.

- 8 s timeout via `AbortController`, like the Gemini wrapper's 15 s.
- A descriptive `User-Agent`; redirects followed.
- Non-2xx maps to `not-found` (404/410) or `unreachable`.
- `Content-Type` must contain `text/html`, otherwise `not-html`.
- Response body capped at 1 MB; anything beyond is truncated.

### Security: SSRF

The server fetches a URL supplied by the user, so `normalizeUrl` rejects, before
any request is made:

- schemes other than `http` and `https` (`file:`, `javascript:`, `data:`, `ftp:`)
- `localhost`, `*.localhost`, `127.0.0.0/8`, `::1`
- `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`
- `169.254.0.0/16` (cloud metadata endpoints)
- hosts with no dot in them

Both the schema and the fetcher call it, so no code path reaches `fetch` with an
unvalidated address. No secret ever leaves the server: `GEMINI_API_KEY` and
`DATABASE_URL` stay server-side, and the fetcher sends no credentials.

### Schemas

```
analyzeUrlSchema      { url }                 normalizeUrl applied, then validated
pageAnalysisSchema    Gemini output           four non-empty trimmed strings
saveCampaignSchema    { url, description, targetAudience, seoTitle, seoDescription }
updateCampaignSchema  { id, description, targetAudience, seoTitle, seoDescription }
```

`updateCampaignSchema` deliberately omits `url`: it is not editable.

Storage ceilings stay well above the advisory SERP budgets so an over-limit draft
is still savable — the meters warn, they never block. Now that the model holds
two kinds of description, the existing constants are renamed to say which is
which:

| Constant | Value | Field |
|---|---|---|
| `CAMPAIGN_URL_MAX` | 2000 | `url` |
| `CAMPAIGN_DESCRIPTION_MAX` | 1000 | `description` (what the page offers) |
| `CAMPAIGN_AUDIENCE_MAX` | 1000 | `targetAudience` |
| `CAMPAIGN_SEO_TITLE_MAX` | 200 | `seoTitle` — renamed from `CAMPAIGN_TITLE_MAX` |
| `CAMPAIGN_SEO_DESCRIPTION_MAX` | 400 | `seoDescription` — was `CAMPAIGN_DESCRIPTION_MAX`, which now means something else |

`CAMPAIGN_KEYWORD_MAX` is removed.

### Server Actions

Each one validates with Zod, calls `domain/`, persists with Prisma, revalidates,
and returns `{ ok: true, data } | { ok: false, error }`. No business logic.

| Action | Feature | Behaviour |
|---|---|---|
| `analyzeUrl` | `seo-generator` | Validate → fetch → extract → thinness check → prompt → Gemini → validate output → return draft. Writes nothing. |
| `saveCampaign` | `campaigns` | Validate → normalise → `prisma.campaign.create` → `revalidatePath('/campaigns')` → return `{ id, url }`. It does not redirect today and still will not: the draft editor shows a success message, whose link now points at `/campaigns/${id}` instead of the list, since the id is already in hand. |
| `updateCampaign` | `campaigns` | Validate → normalise → `prisma.campaign.update` → `revalidatePath('/campaigns/[id]')`. |

`analyzeUrl` maps `PageFetchError.reason` and `GeminiError.reason` to the message
tables below. Anything unanticipated is logged server-side and surfaces as the
generic unavailable message. Stack traces never reach the client.

## UX and accessibility

**Home page.** A single `type="url"` input with a linked `<label>`, placeholder
`https://example.com/product`, and an *Analyze* button. The call chains a fetch
and a Gemini round-trip — 3 to 6 seconds — so the pending state is explicit:
"Reading the page and drafting your copy… this takes a few seconds."

One `role="status" aria-live="polite"` region carries pending, error and success.
Character meters stay outside it, as they do today, so they are not announced on
every keystroke.

**Error messages.**

| Reason | Message |
|---|---|
| `invalid-url` | That does not look like a public web address. |
| `not-found` | We could not find that page (404). Check the address. |
| `unreachable` | That page could not be reached. |
| `timeout` | The page took too long to answer. |
| `not-html` | That link is not a web page we can read. |
| `too-thin` | There is not enough readable text on that page to analyse. |

The four existing Gemini messages are kept, with the `empty` one reworded away
from "rephrasing your keyword".

**Draft editor.** Four fields: description and target audience as textareas, SEO
title as an input with its meter, meta description as a textarea with its meter.
The analysed URL shows above them, read-only.

**Detail page.** The same four fields, prefilled, in `campaign-edit-form.tsx`,
with a *Save changes* button and confirmation in an `aria-live` region. The
source URL renders as a read-only external link. `updatedAt` shows next to
`createdAt` only when the two differ, so an untouched campaign reads cleanly. The
tracking-links section is unchanged apart from its prefilled defaults.

**Campaign list.** Each row shows the URL host in place of the keyword, with the
SEO title as the heading.

Mobile-first layout, visible focus, sufficient contrast, and the existing
non-violet palette throughout.

## Testing

Vitest, on pure domain and schema code only — matching what the repository
already does. The fetcher and the actions are I/O and wiring, and are not unit
tested.

`src/domain/page-analysis.test.ts`
- `normalizeUrl`: missing scheme prefixed; `ftp://`, `javascript:`, `data:`
  rejected; `localhost`, `127.0.0.1`, `10.0.0.5`, `192.168.1.1`,
  `169.254.169.254` rejected; a normal public URL preserved
- `extractPageContent`: script and style bodies removed; meta description read;
  `h1`–`h3` collected; whitespace collapsed; text truncated at 6000
- `hasEnoughContent`: at the threshold, below it, and with an empty title
- `deriveUtmCampaignSlug`: host plus path, trailing slash, empty path
- `buildAnalysisPrompt`: contains the URL, both character budgets, and the four
  requested field names

`src/schemas/campaign.test.ts` is updated for the new shape, and a new
`src/schemas/seo.test.ts` covers `analyzeUrlSchema` (a bad URL surfaces as a
field error, not a thrown exception) and `pageAnalysisSchema` (an empty field
from the model is rejected).

Existing `utm.test.ts` and `campaign.test.ts` cases that reference `keyword` are
rewritten, not deleted.

## Out of scope

- The `GET /api/campaigns` Route Handler, which does not exist yet.
- Ad variant generation (lot 2).
- Re-analysing a saved campaign from its URL.
- Deleting a campaign.
- Any authentication.
