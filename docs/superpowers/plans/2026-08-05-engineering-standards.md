# Engineering standards pass — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move every test into a top-level `tests/` tree, write the `GET /api/campaigns` Route Handler the documentation already promises, and correct the documentation that describes the wrong stack.

**Architecture:** Tests relocate by `git mv` into a `tests/` tree mirroring `src/`, with all imports normalized to the `@/` alias so they no longer depend on their own location. The new endpoint splits in two: a pure `toPublicCampaign()` mapper in `src/domain/campaign.ts` that is unit-tested without a database, and a thin Route Handler in `src/app/api/campaigns/route.ts` that only queries, maps, and handles failure. Documentation is corrected last, once the code it describes exists.

**Tech Stack:** Next.js 16.3 (App Router), TypeScript strict, Vitest 4, Prisma 7, Zod 4.

**Spec:** `docs/superpowers/specs/2026-08-05-engineering-standards-design.md`

## Global Constraints

- **Do NOT commit.** The user commits themselves (CLAUDE.md, Git section). Every task ends at a verification step, never a `git commit`. Work stays on branch `chore/engineering-standards`.
- **No `any`.** TypeScript strict. Exported functions carry explicit return types.
- **`src/domain/` stays pure** — no imports of `next`, `prisma`, `react`, no `fetch`.
- **Route Handler contract** (CLAUDE.md): wraps logic in try/catch, returns 200 on success and 500 on failure with a JSON body, reads through `src/lib/db.ts`, never instantiates `new PrismaClient()`, never returns secrets or internal fields.
- **No cache directive on the Route Handler.** Verified in `node_modules/next/dist/docs/01-app/01-getting-started/15-route-handlers.md`: handlers are uncached by default in Next 16 and Cache Components is not enabled in `next.config.ts`.
- **Filenames kebab-case**, components PascalCase, variables and functions camelCase.
- **Existing test bodies are not rewritten.** Only their import lines change. All 196 existing tests must still pass.

---

### Task 1: Relocate the test suite to `tests/`

**Files:**
- Move: `src/domain/{ad-copy,campaign,page-analysis,seo,utm}.test.ts` → `tests/domain/`
- Move: `src/schemas/{ad-copy,campaign,seo,utm}.test.ts` → `tests/schemas/`
- Modify: `vitest.config.mts`

**Interfaces:**
- Consumes: nothing.
- Produces: the `tests/` tree that Tasks 2 and 3 add files to. After this task, `tests/domain/campaign.test.ts` and `tests/schemas/*.test.ts` exist and every test imports via `@/`.

- [ ] **Step 1: Record the baseline**

Run: `npm test`
Expected: `Test Files 9 passed (9)`, `Tests 196 passed (196)`. Write the numbers down — they must be identical at the end of this task.

- [ ] **Step 2: Move the files with git so history follows them**

```bash
mkdir -p tests/domain tests/schemas
git mv src/domain/ad-copy.test.ts tests/domain/ad-copy.test.ts
git mv src/domain/campaign.test.ts tests/domain/campaign.test.ts
git mv src/domain/page-analysis.test.ts tests/domain/page-analysis.test.ts
git mv src/domain/seo.test.ts tests/domain/seo.test.ts
git mv src/domain/utm.test.ts tests/domain/utm.test.ts
git mv src/schemas/ad-copy.test.ts tests/schemas/ad-copy.test.ts
git mv src/schemas/campaign.test.ts tests/schemas/campaign.test.ts
git mv src/schemas/seo.test.ts tests/schemas/seo.test.ts
git mv src/schemas/utm.test.ts tests/schemas/utm.test.ts
```

- [ ] **Step 3: Rewrite the relative imports to `@/` aliases**

The moved files import their subject relatively (`from './utm'`), which now points nowhere. In `tests/domain/` a relative import meant `src/domain/`; in `tests/schemas/` it meant `src/schemas/`:

```bash
sed -i '' "s|from '\./|from '@/domain/|g" tests/domain/*.test.ts
sed -i '' "s|from '\./|from '@/schemas/|g" tests/schemas/*.test.ts
```

Imports already written as `@/domain/...` are untouched by these patterns — the `\./` anchor only matches relative specifiers.

- [ ] **Step 4: Verify no relative import survives**

Run: `grep -rn "from '\./" tests/`
Expected: no output. If anything prints, fix that line by hand to the matching `@/` path.

- [ ] **Step 5: Point Vitest at the new tree**

In `vitest.config.mts`, replace the include glob:

```ts
  test: {
    include: ['tests/**/*.test.ts'],
  },
```

This narrows discovery deliberately: a `.test.ts` file left behind in `src/` will no longer run, so the tooling enforces the convention instead of a reviewer having to.

- [ ] **Step 6: Verify the suite is intact**

Run: `npm test`
Expected: `Test Files 9 passed (9)`, `Tests 196 passed (196)` — byte-identical to Step 1. A different count means a file was missed or double-counted.

- [ ] **Step 7: Verify `src/` holds no tests**

Run: `find src -name "*.test.ts"`
Expected: no output.

- [ ] **Step 8: Verify types and lint still pass**

Run: `npx tsc --noEmit && npm run lint`
Expected: both silent. (`npm run typecheck` does not exist yet — Task 4 adds it.)

---

### Task 2: `toPublicCampaign()` — the pure mapper

**Files:**
- Modify: `src/domain/campaign.ts` (append; the file ends at line 46)
- Test: `tests/domain/campaign.test.ts` (append a new `describe` block)

**Interfaces:**
- Consumes: the `tests/` tree from Task 1.
- Produces, for Task 3:

```ts
export interface CampaignRow {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number; adVariants: number };
}

export interface PublicCampaign {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  utmLinkCount: number;
  adVariantCount: number;
}

export function toPublicCampaign(row: CampaignRow): PublicCampaign;
```

`createdAt` crosses from `Date` to an ISO string here, inside the domain, so the Route Handler does no shaping of its own and the conversion is covered by a unit test.

- [ ] **Step 1: Write the failing tests**

Append to `tests/domain/campaign.test.ts`. Add `toPublicCampaign` and the `CampaignRow` type to the existing `from '@/domain/campaign'` import block at the top of the file rather than adding a second import statement:

```ts
describe('toPublicCampaign', () => {
  const row: CampaignRow = {
    id: 'clx1',
    url: 'https://example.com/product',
    description: 'A standing desk for small flats.',
    targetAudience: 'Remote workers in cities',
    seoTitle: 'Standing desks for small flats',
    seoDescription: 'Compact standing desks that fit a studio.',
    createdAt: new Date('2026-08-05T14:22:10.000Z'),
    _count: { utmLinks: 3, adVariants: 2 },
  };

  it('flattens the relation counts', () => {
    const result = toPublicCampaign(row);

    expect(result.utmLinkCount).toBe(3);
    expect(result.adVariantCount).toBe(2);
  });

  it('reports zero for a campaign with no links or variants', () => {
    const result = toPublicCampaign({ ...row, _count: { utmLinks: 0, adVariants: 0 } });

    expect(result.utmLinkCount).toBe(0);
    expect(result.adVariantCount).toBe(0);
  });

  it('serialises createdAt as an ISO string', () => {
    expect(toPublicCampaign(row).createdAt).toBe('2026-08-05T14:22:10.000Z');
  });

  it('exposes exactly the public field set and nothing else', () => {
    // The endpoint is unauthenticated: a column added to the model later must not
    // reach the public payload just because someone widened the Prisma select.
    expect(Object.keys(toPublicCampaign(row)).sort()).toEqual([
      'adVariantCount',
      'createdAt',
      'description',
      'id',
      'seoDescription',
      'seoTitle',
      'targetAudience',
      'url',
      'utmLinkCount',
    ]);
  });

  it('drops the raw _count object', () => {
    expect(toPublicCampaign(row)).not.toHaveProperty('_count');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run tests/domain/campaign.test.ts`
Expected: FAIL — TypeScript cannot resolve `toPublicCampaign` or `CampaignRow` from `@/domain/campaign`.

- [ ] **Step 3: Implement the mapper**

Append to `src/domain/campaign.ts`:

```ts
/**
 * The row shape `GET /api/campaigns` selects. Declared here rather than derived
 * from Prisma's types so this file keeps its no-framework-imports contract.
 */
export interface CampaignRow {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number; adVariants: number };
}

/** What the public endpoint is allowed to return. */
export interface PublicCampaign {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: string;
  utmLinkCount: number;
  adVariantCount: number;
}

/**
 * Shape a stored campaign into its public form: relation counts flattened,
 * timestamp serialised, every field named explicitly so widening the query
 * cannot silently widen the payload.
 */
export function toPublicCampaign(row: CampaignRow): PublicCampaign {
  return {
    id: row.id,
    url: row.url,
    description: row.description,
    targetAudience: row.targetAudience,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    createdAt: row.createdAt.toISOString(),
    utmLinkCount: row._count.utmLinks,
    adVariantCount: row._count.adVariants,
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run tests/domain/campaign.test.ts`
Expected: PASS, with 5 more tests than before.

- [ ] **Step 5: Verify nothing else broke**

Run: `npm test && npx tsc --noEmit && npm run lint`
Expected: 201 tests pass (196 + 5), typecheck and lint silent.

---

### Task 3: `GET /api/campaigns` Route Handler

**Files:**
- Create: `src/app/api/campaigns/route.ts`
- Create: `tests/app/api/campaigns.test.ts`

**Interfaces:**
- Consumes: `toPublicCampaign`, `CampaignRow`, `PublicCampaign` from `@/domain/campaign` (Task 2); `db` from `@/lib/db`.
- Produces: `export async function GET(): Promise<Response>` and `export const MAX_CAMPAIGNS: number`.

The handler returns a native `Response` via `Response.json()`, not `NextResponse`. Next's own docs describe Route Handlers as built on the Web `Request`/`Response` APIs, and staying on the native object means the test needs no Next runtime to read the result back.

- [ ] **Step 1: Write the failing test**

Create `tests/app/api/campaigns.test.ts`. Vitest hoists the `vi.mock` factory above the imports, so importing the route never touches a real database. The mock function must be created inside `vi.hoisted()` — a plain `const findMany = vi.fn()` would still be in the temporal dead zone when the hoisted factory runs, and the suite would fail with "Cannot access 'findMany' before initialization":

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, MAX_CAMPAIGNS } from '@/app/api/campaigns/route';

const { findMany } = vi.hoisted(() => ({ findMany: vi.fn() }));

vi.mock('@/lib/db', () => ({
  db: { campaign: { findMany } },
}));

const row = {
  id: 'clx1',
  url: 'https://example.com/product',
  description: 'A standing desk for small flats.',
  targetAudience: 'Remote workers in cities',
  seoTitle: 'Standing desks for small flats',
  seoDescription: 'Compact standing desks that fit a studio.',
  createdAt: new Date('2026-08-05T14:22:10.000Z'),
  _count: { utmLinks: 3, adVariants: 2 },
};

describe('GET /api/campaigns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 200 with the public payload', async () => {
    findMany.mockResolvedValue([row]);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      campaigns: [
        {
          id: 'clx1',
          url: 'https://example.com/product',
          description: 'A standing desk for small flats.',
          targetAudience: 'Remote workers in cities',
          seoTitle: 'Standing desks for small flats',
          seoDescription: 'Compact standing desks that fit a studio.',
          createdAt: '2026-08-05T14:22:10.000Z',
          utmLinkCount: 3,
          adVariantCount: 2,
        },
      ],
    });
  });

  it('returns an empty list rather than 404 when there are no campaigns', async () => {
    findMany.mockResolvedValue([]);

    const response = await GET();

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ campaigns: [] });
  });

  it('bounds and orders the query', async () => {
    findMany.mockResolvedValue([]);

    await GET();

    expect(findMany).toHaveBeenCalledTimes(1);
    const args = findMany.mock.calls[0][0];
    expect(args.take).toBe(MAX_CAMPAIGNS);
    expect(args.orderBy).toEqual({ createdAt: 'desc' });
  });

  it('selects only public fields', async () => {
    findMany.mockResolvedValue([]);

    await GET();

    // An allowlist, asserted: adding a column to the model must not leak it.
    const args = findMany.mock.calls[0][0];
    expect(Object.keys(args.select).sort()).toEqual([
      '_count',
      'createdAt',
      'description',
      'id',
      'seoDescription',
      'seoTitle',
      'targetAudience',
      'url',
    ]);
  });

  it('returns 500 with a plain message when the query fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    findMany.mockRejectedValue(new Error('connection terminated unexpectedly'));

    const response = await GET();

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({ error: 'Could not load campaigns.' });
  });

  it('never leaks the underlying error to the client', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    findMany.mockRejectedValue(new Error('relation "Campaign" does not exist'));

    const body = await (await GET()).text();

    expect(body).not.toContain('relation');
    expect(body).not.toContain('Campaign');
    expect(body).not.toContain('stack');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run tests/app/api/campaigns.test.ts`
Expected: FAIL — `Cannot find module '@/app/api/campaigns/route'`.

- [ ] **Step 3: Write the handler**

Create `src/app/api/campaigns/route.ts`:

```ts
import { toPublicCampaign } from '@/domain/campaign';
import { db } from '@/lib/db';

/**
 * The endpoint is public and unpaginated, so the payload needs a ceiling.
 * Generous for this dataset, and bounded is the point.
 */
export const MAX_CAMPAIGNS = 100;

/**
 * Public, read-only list of campaigns. Never mutates. The `select` below is an
 * allowlist: a column added to the model stays invisible here until someone
 * adds it deliberately.
 */
export async function GET(): Promise<Response> {
  try {
    const rows = await db.campaign.findMany({
      select: {
        id: true,
        url: true,
        description: true,
        targetAudience: true,
        seoTitle: true,
        seoDescription: true,
        createdAt: true,
        _count: { select: { utmLinks: true, adVariants: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_CAMPAIGNS,
    });

    return Response.json({ campaigns: rows.map(toPublicCampaign) });
  } catch (error) {
    // Log the cause server-side; the client gets a sentence, never a stack trace
    // or a Prisma message that would describe the schema.
    console.error('GET /api/campaigns failed', error);
    return Response.json({ error: 'Could not load campaigns.' }, { status: 500 });
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run tests/app/api/campaigns.test.ts`
Expected: PASS, 6 tests.

If instead it fails on the `select` type — Prisma's `findMany` is strict about `_count` — confirm the relation names match `prisma/schema.prisma`: they are `utmLinks` and `adVariants` on the `Campaign` model.

- [ ] **Step 5: Verify the whole suite**

Run: `npm test && npx tsc --noEmit && npm run lint`
Expected: 207 tests pass (196 + 5 + 6), typecheck and lint silent.

- [ ] **Step 6: Exercise the endpoint for real**

Run `npm run dev`, then in another shell:

```bash
curl -s http://localhost:3000/api/campaigns | head -40
```

Expected: HTTP 200 and a `{"campaigns":[…]}` body whose entries carry `utmLinkCount` and `adVariantCount`. An empty database gives `{"campaigns":[]}` — also correct. Stop the dev server afterwards.

---

### Task 4: Correct the documentation and the scripts

**Files:**
- Modify: `README.md`
- Modify: `CLAUDE.md` (the "Data model" section)
- Modify: `package.json`

**Interfaces:**
- Consumes: the endpoint from Task 3, which the README section now documents.
- Produces: `npm run typecheck`.

- [ ] **Step 1: Fix `package.json`**

Change `"name": "my-app"` to `"name": "campaignforge"`, and add a `typecheck` script beside `lint`:

```json
    "lint": "eslint",
    "typecheck": "tsc --noEmit",
```

- [ ] **Step 2: Verify the new script**

Run: `npm run typecheck`
Expected: silent, exit 0.

- [ ] **Step 3: Correct the README's stack claims**

Four factual errors, each verifiable against the repo:

- Tech stack table: `Next.js 15 (App Router, TypeScript)` → `Next.js 16 (App Router, TypeScript)`. Check `package.json`: `next` is `16.3.0`.
- Tech stack table: `Google Gemini (gemini-2.0-flash)` → `Google Gemini (gemini-3.6-flash)`. Check `src/lib/gemini.ts:3`: `GEMINI_MODEL = 'gemini-3.6-flash'`. The code was always on 3.6; only the README was wrong.
- Data model paragraph: it describes a `Campaign` of "keyword, SEO title, SEO description". The column is `url`, plus `description` and `targetAudience` (see `prisma/schema.prisma`). Rewrite it to: a `Campaign` (source URL, product description, target audience, SEO title, SEO description) has many `UtmLink` records and many `AdVariant` records.
- Intro paragraph: it opens "Enter a keyword and an AI generates…". The app analyses a URL. Rewrite to describe pasting a product URL, which the AI analyses into a description, an audience, and SEO copy.

- [ ] **Step 4: Add the missing feature and route to the README**

In the Features list, add the ad generator between the UTM builder and the UX bullet:

```markdown
- **Ad variant generator** — generates Google Ads and Meta ad copy for a campaign,
  each variant already inside that platform's character limits, editable before saving.
```

In the `src/` tree diagram, add the API route under `app/` and the third feature folder:

```
├── app/            # Routing and pages (compose features, no business logic)
│   └── api/
│       └── campaigns/  # GET /api/campaigns — public, read-only
├── features/       # seo-generator, campaigns, utm-builder, ad-generator
```

- [ ] **Step 5: Document the endpoint in the README**

Add a section after "Architecture":

````markdown
## Public API

One read-only endpoint. Every mutation goes through a Server Action instead, so
this is the only HTTP route the app exposes.

```
GET /api/campaigns  →  200
```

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

Returns the 100 most recent campaigns, newest first. The field list is an
allowlist in the handler's Prisma `select`, so nothing internal is exposed. On
failure it returns 500 with `{ "error": "Could not load campaigns." }` and logs
the cause server-side only. It is public and is not an authorisation boundary.
````

- [ ] **Step 6: Add the missing scripts to the README table**

```markdown
| `npm test`                | Run the test suite (Vitest)          |
| `npm run typecheck`       | Type-check without emitting          |
```

- [ ] **Step 7: Document the test layout in the README**

Add after the `src/` tree so a reviewer knows where tests live without hunting:

````markdown
Tests live in a top-level `tests/` tree that mirrors `src/`, so shipped code and
test code never interleave:

```
tests/
├── domain/     # Pure business rules
├── schemas/    # Zod schema behaviour
└── app/api/    # Route Handler, with the Prisma client mocked
```
````

- [ ] **Step 8: Correct the CLAUDE.md data model**

The "Data model" section still lists `keyword` and omits `AdVariant`. Replace its bullet list with:

```markdown
- `Campaign`: `id`, `url`, `description`, `targetAudience`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `utmLinks[]`, `adVariants[]`.
- `UtmLink`: `id`, `campaignId` (FK, onDelete Cascade), `baseUrl`, `utmSource`, `utmMedium`, `utmCampaign`, `finalUrl`, `createdAt`.
- `AdVariant`: `id`, `campaignId` (FK, onDelete Cascade), `platform`, `headline`, `description`, `cta`, `createdAt`.
```

- [ ] **Step 9: Full verification**

Run all four and capture the output:

```bash
npm test && npm run lint && npm run typecheck && npm run build
```

Expected: 207 tests pass; lint silent; typecheck silent; build succeeds and lists `/api/campaigns` among the routes.

- [ ] **Step 10: Structural check**

```bash
find src -name "*.test.ts"          # expect: no output
git status --short                   # expect: only intended files
```

- [ ] **Step 11: Hand back to the user for review**

Do not commit. Report the verification output and the file list, and let the user commit. Suggested split if they want one, per the CLAUDE.md convention of small logical units:

- `test: move test suite into a top-level tests directory`
- `feat: add public read-only GET /api/campaigns route handler`
- `docs: correct stack, data model, and API documentation`
