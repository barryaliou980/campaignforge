# Engineering standards pass — design

**Date:** 2026-08-05
**Branch:** `chore/engineering-standards` (cut from `feature/design-refresh`)
**Status:** approved, ready for implementation planning

## Goal

Make the repository legible to a reviewer reading it cold, and close the one gap
between what the project claims and what it ships.

Three things, in order of weight:

1. Tests move out of `src/` into a top-level `tests/` tree, so the boundary
   between shipped code and test code is physical rather than a naming
   convention.
2. `GET /api/campaigns` gets written. The CLAUDE.md and the README both describe
   it as the project's single public read-only endpoint; it does not exist. That
   is the only place where the documentation describes code that was never
   written.
3. The documentation stops lying about the stack — wrong framework version, wrong
   AI model, a data model two migrations out of date.

This is a structural and documentation pass. No user-facing behaviour changes,
and the 196 existing tests must still pass unmodified except for their import
lines.

## Decisions

| Question | Decision |
|---|---|
| Test location | Top-level `tests/`, mirroring `src/` one-for-one: `tests/domain/utm.test.ts` covers `src/domain/utm.ts`. No `unit/` vs `integration/` split — at ten files the extra directory level costs more than the vocabulary buys, and the mirror needs no classification decision per file. |
| Test imports | All imports become `@/` alias imports. Today the suites mix relative (`from './utm'`) and aliased (`from '@/domain/utm'`) styles; relative paths break on the move anyway, so uniforming them is free and makes the suites indifferent to where they live. |
| Vitest discovery | `include: ['tests/**/*.test.ts']`. Narrowing the glob means a stray `.test.ts` left in `src/` stops being executed, which turns the convention into something the tooling enforces. |
| API payload shape | Public campaign fields plus `utmLinkCount` and `adVariantCount`. Nested relations were rejected: the payload would grow without bound and widen the public surface for no consumer that exists. Counts come from Prisma's `_count` in the same query, so there is no N+1. |
| Field selection | An explicit Prisma `select`, never `include` and never a bare `findMany`. The allowlist is written out in the handler, so a future column is invisible to the public endpoint until someone deliberately adds it. |
| Where the mapping lives | A pure `toPublicCampaign()` in `src/domain/campaign.ts`. The CLAUDE.md rule is that a Route Handler orchestrates and the domain holds the logic; shaping a database row into a public DTO is a transformation, and putting it in `domain/` makes it testable without Prisma or Next. |
| Payload bound | `take: 100`, ordered by `createdAt` descending. An unbounded public list endpoint is a liability; 100 is generous for this dataset and turns an unbounded response into a bounded one. Not pagination — there is no consumer asking for page two, and YAGNI applies. |
| Error contract | `try/catch` around the query. 200 with `{ campaigns: [...] }`, 500 with `{ error: "<plain message>" }`. The caught error is logged server-side only; no stack trace, no Prisma message, nothing about the schema reaches the client. |
| Caching | No cache directive at all. Verified against `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`: Route Handlers are not cached by default in Next 16, and caching is opt-in via `export const dynamic = 'force-static'`. The Cache Components model would change this, but it is not enabled in `next.config.ts`. So the endpoint already runs per request, and adding `force-dynamic` would be noise that implies a default that does not exist. |
| Documentation scope | README and CLAUDE.md only. Both describe the stack incorrectly today, and both are read by a human deciding whether to trust the code. The spec and plan files under `docs/superpowers/` are dated historical records and stay as written. |
| CI and coverage | Out of scope, deliberately. See "Not doing". |

## What changes

### `tests/`

```
tests/
├── domain/
│   ├── ad-copy.test.ts
│   ├── campaign.test.ts
│   ├── page-analysis.test.ts
│   ├── seo.test.ts
│   └── utm.test.ts
├── schemas/
│   ├── ad-copy.test.ts
│   ├── campaign.test.ts
│   ├── seo.test.ts
│   └── utm.test.ts
└── app/
    └── api/
        └── campaigns.test.ts
```

Nine files move by `git mv`, so the history follows them. Their bodies are
untouched apart from the import lines. One file is new:
`tests/app/api/campaigns.test.ts`.

`vitest.config.mts` narrows its `include` glob. `tsconfig.json` needs no change —
its `**/*.ts` already covers the new tree, and the `@/*` path alias already
resolves.

### `GET /api/campaigns`

New file `src/app/api/campaigns/route.ts`. Reads through `src/lib/db.ts`, never
instantiates a client. Success:

```json
{
  "campaigns": [
    {
      "id": "clx…",
      "url": "https://example.com/product",
      "description": "…",
      "targetAudience": "…",
      "seoTitle": "…",
      "seoDescription": "…",
      "createdAt": "2026-08-05T14:22:10.000Z",
      "utmLinkCount": 3,
      "adVariantCount": 2
    }
  ]
}
```

Failure: HTTP 500, `{ "error": "Could not load campaigns." }`.

New pure function in `src/domain/campaign.ts`:

```ts
export function toPublicCampaign(row: CampaignRow): PublicCampaign
```

It takes the selected row including its `_count`, and returns the DTO with the
counts flattened. Pure: no imports from `next`, `prisma`, or `react`, per the
`src/domain/` rule.

### Documentation

`README.md`:

- Next.js 16.3 replaces the claimed Next.js 15.
- `gemini-3.6-flash` replaces the claimed `gemini-2.0-flash`. The code has been
  on 3.6 since it was written; only the README was wrong.
- The data model section describes `url` / `description` / `targetAudience`, not
  the long-removed `keyword`, and mentions `AdVariant`.
- The ad-generator feature joins the feature list and the `src/` tree diagram.
- A short API section documenting `GET /api/campaigns` with the payload above.
- `npm test` and `npm run typecheck` join the scripts table.

`CLAUDE.md`: the "Data model" section is corrected the same way — `Campaign` no
longer has `keyword`, and `AdVariant` is listed alongside `UtmLink`.

`package.json`: `name` becomes `campaignforge`; a `typecheck` script running
`tsc --noEmit` is added.

## Testing

`tests/domain/campaign.test.ts` gains cases for `toPublicCampaign`:

- a campaign with no relations maps to counts of zero
- a campaign with relations maps `_count` to `utmLinkCount` / `adVariantCount`
- fields outside the allowlist never appear on the returned object

`tests/app/api/campaigns.test.ts` is new and mocks `@/lib/db` with
`vi.mock`, so no database is required:

- 200 with the documented body shape when the query resolves
- the query is issued with the bound and the ordering the design specifies
- 500 with a plain error body when the query rejects, and the response contains
  no stack trace and no Prisma internals

## Verification

Run and show output for all four:

- `npm test` — the 196 existing tests pass, plus the new ones
- `npm run lint`
- `npm run typecheck`
- `npm run build`

Plus one structural check: `find src -name "*.test.ts"` returns nothing.

## Not doing

Recorded so these read as choices rather than oversights:

- **No CI workflow.** Considered and dropped for this pass.
- **No coverage tooling or thresholds.** A coverage number on a suite this size
  invites gaming more than it informs.
- **No tests for `src/features/*/actions.ts` or `src/lib/`.** These are currently
  untested. Testing them means mocking Prisma and the Gemini SDK, which is a
  larger piece of work than this pass covers. It remains the most valuable next
  step for test quality.
- **No refactoring of application code.** Nothing in `src/features/`,
  `src/components/`, or the existing `src/domain/` logic is restructured. The
  only production code added is the Route Handler and its mapping function.
