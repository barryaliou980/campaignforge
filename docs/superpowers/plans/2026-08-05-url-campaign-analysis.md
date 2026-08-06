# URL-driven campaign analysis — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the keyword input with a page URL that the server fetches and analyses, producing an editable description, target audience, SEO title and meta description, all of which stay editable on the campaign detail page.

**Architecture:** A pure `src/domain/page-analysis.ts` owns URL normalisation, HTML extraction and prompt building; `src/lib/page-fetcher.ts` owns the single new network call; the `analyzeUrl` Server Action chains them and hands Gemini's JSON back as an editable draft. Persistence stays two Server Actions (`saveCampaign`, `updateCampaign`) over a `Campaign` model whose `keyword` column is replaced by `url`, `description` and `targetAudience`.

**Tech Stack:** Next.js 15 App Router, TypeScript strict, Prisma + PostgreSQL, `@google/genai` (`gemini-3.6-flash`), Zod, Tailwind, shadcn/ui primitives, Vitest.

**Spec:** `docs/superpowers/specs/2026-08-04-url-campaign-analysis-design.md`

## Global Constraints

- **Commit once per task, on the feature branch.** The owner waived `CLAUDE.md`'s "never commit" rule for this plan on 2026-08-05, so that the history lands in the small logical units the same file asks for. Use the "Suggested message" at the end of each task verbatim as the commit message, and append the trailer `Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>`. Stage only the files your task lists — never `git add -A`, which would sweep in the untracked `docs/superpowers/` files and other tasks' work. **Never push.** The owner reviews and pushes.
- **Branch:** all work happens on `feature/url-analysis`, cut from `feature/utm-builder` in Task 1.
- `src/domain/` files must not import `next`, `prisma`, `react`, or call `fetch`. No new npm dependency is added by this plan.
- No `any`. Explicit types on every exported signature.
- Server Actions start with `'use server'`, validate with Zod first, wrap logic in try/catch, and return `{ ok: true, data } | { ok: false, error }`. Stack traces never reach the client.
- Server Components by default; `'use client'` only where state or interactivity demands it.
- UI copy is in English. Filenames kebab-case, components PascalCase, variables camelCase.
- Do not edit `src/components/ui/` by hand.
- **Expected mid-plan breakage:** from Task 4 through Task 14 the app does not typecheck, because the domain contract changes before its consumers do. This is intentional; `npm run build` is only expected to pass at Task 15.
- **Correction discovered during execution (Task 4):** the original claim that `npm test` stays green throughout was wrong. `src/domain/campaign.ts` reads `KEYWORD_RANGE` at module top level, so removing it in Task 4 crashes `src/domain/campaign.test.ts` (6 tests) and `src/schemas/campaign.test.ts` (9 tests) at *import*, not merely at typecheck. Those 15 tests are red from Task 4 until Task 6 rewrites both files. During Tasks 4 and 5, judge success by "the tests that still load all pass, and the red files are exactly those two"; full green returns at Task 6.

---

### Task 1: Branch and Prisma schema

**Files:**
- Modify: `prisma/schema.prisma:10-17`

**Interfaces:**
- Consumes: nothing.
- Produces: a `Campaign` model with `url`, `description`, `targetAudience`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `utmLinks`. The regenerated Prisma client types every later task depends on.

- [ ] **Step 1: Cut the branch**

```bash
git checkout -b feature/url-analysis
```

- [ ] **Step 2: Replace the Campaign model**

In `prisma/schema.prisma`, replace the whole `Campaign` block with:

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

Leave the `UtmLink` model and the `generator`/`datasource` blocks untouched.

- [ ] **Step 3: Apply the migration**

```bash
npx prisma migrate dev --name url_driven_campaign
```

The three new columns are `NOT NULL` with no default and `keyword` is dropped, so Prisma will warn that existing `Campaign` rows cannot be preserved. **Accept the reset** — the spec records this as an approved assumption: those rows are test data.

- [ ] **Step 4: Regenerate the client**

```bash
npx prisma generate
```

- [ ] **Step 5: Verify the generated model**

```bash
grep -n "targetAudience" src/generated/prisma/models/Campaign.ts | head -3
```

Expected: at least one match. If there is none, `prisma generate` did not pick up the schema — re-run Step 4 before continuing.

- [ ] **Step 6: Checkpoint**

Run: `npm test`
Expected: PASS (nothing in `src/domain/` or `src/schemas/` has changed yet).

Suggested message for the owner to commit:
`feat: replace campaign keyword with url, description and target audience in schema`

---

### Task 2: `normalizeUrl`

**Files:**
- Create: `src/domain/page-analysis.ts`
- Create: `src/domain/page-analysis.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `normalizeUrl(raw: string): string | null` — returns a canonical absolute URL string, or `null` when the input is not a public `http`/`https` address. Returns `null` rather than throwing so a Zod schema can turn it into an ordinary field error.

- [ ] **Step 1: Write the failing tests**

Create `src/domain/page-analysis.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { normalizeUrl } from './page-analysis';

describe('normalizeUrl', () => {
  it('assumes https when the scheme is missing', () => {
    expect(normalizeUrl('example.com/shoes')).toBe('https://example.com/shoes');
  });

  it('keeps an explicit http scheme', () => {
    expect(normalizeUrl('http://example.com/shoes')).toBe('http://example.com/shoes');
  });

  it('preserves the path and the query string', () => {
    expect(normalizeUrl('https://example.com/a/b?c=1&d=2')).toBe(
      'https://example.com/a/b?c=1&d=2',
    );
  });

  it('keeps an explicit port', () => {
    expect(normalizeUrl('example.com:8080/shoes')).toBe('https://example.com:8080/shoes');
  });

  it('drops the fragment, which the server never sees anyway', () => {
    expect(normalizeUrl('https://example.com/a#section')).toBe('https://example.com/a');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeUrl('  https://example.com/  ')).toBe('https://example.com/');
  });

  it('rejects an empty or blank input', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('   ')).toBeNull();
  });

  it('rejects schemes other than http and https', () => {
    expect(normalizeUrl('ftp://example.com')).toBeNull();
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('data:text/html,<h1>hi</h1>')).toBeNull();
    expect(normalizeUrl('file:///etc/passwd')).toBeNull();
  });

  it('rejects loopback and link-local hosts', () => {
    expect(normalizeUrl('http://localhost:3000')).toBeNull();
    expect(normalizeUrl('http://app.localhost')).toBeNull();
    expect(normalizeUrl('http://127.0.0.1')).toBeNull();
    expect(normalizeUrl('http://0.0.0.0')).toBeNull();
    expect(normalizeUrl('http://[::1]')).toBeNull();
  });

  it('rejects private network ranges', () => {
    expect(normalizeUrl('http://10.0.0.5')).toBeNull();
    expect(normalizeUrl('http://192.168.1.1')).toBeNull();
    expect(normalizeUrl('http://172.16.0.1')).toBeNull();
    expect(normalizeUrl('http://172.31.255.254')).toBeNull();
  });

  it('rejects the cloud metadata endpoint', () => {
    expect(normalizeUrl('http://169.254.169.254/latest/meta-data/')).toBeNull();
  });

  it('accepts a public host that merely starts with a private-looking number', () => {
    expect(normalizeUrl('https://172.32.0.1/page')).toBe('https://172.32.0.1/page');
  });

  it('rejects a host with no dot in it', () => {
    expect(normalizeUrl('http://intranet/page')).toBeNull();
  });

  it('rejects garbage that cannot parse as a URL', () => {
    expect(normalizeUrl('http://')).toBeNull();
    expect(normalizeUrl('not a url at all')).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/page-analysis.test.ts`
Expected: FAIL — `Failed to resolve import "./page-analysis"`.

- [ ] **Step 3: Write the implementation**

Create `src/domain/page-analysis.ts`:

```ts
/**
 * Page-analysis business rules: what counts as a fetchable address, what is worth
 * extracting from a page, and the prompt built from it.
 *
 * Pure by contract — no framework imports, no I/O — so it stays testable in a
 * plain Node process.
 */

/** A scheme is only honoured when it is followed by `//`; `example.com:8080` is a host, not a scheme. */
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * Hosts the server must never be talked into fetching. This is the SSRF guard:
 * the address comes from the user, and the server sits inside a private network
 * with a cloud metadata endpoint one request away.
 */
const BLOCKED_HOST_PATTERNS: readonly RegExp[] = [
  /^localhost$/i,
  /\.localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
];

/**
 * Canonicalises a user-supplied address, or returns `null` when it is not a
 * public http(s) URL. Null rather than a throw: callers surface this as an
 * ordinary field error, not an exception.
 */
export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();

  if (trimmed === '') {
    return null;
  }

  const candidate = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;

  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  const host = url.hostname;

  // Bracketed IPv6 and single-label hosts are intranet-shaped, never a public page.
  if (!host.includes('.')) {
    return null;
  }

  if (BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
    return null;
  }

  url.hash = '';

  return url.toString();
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/page-analysis.test.ts`
Expected: PASS, 14 tests.

- [ ] **Step 5: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: add public-url normalisation with an SSRF guard`

---

### Task 3: `extractPageContent` and `hasEnoughContent`

**Files:**
- Modify: `src/domain/page-analysis.ts`
- Modify: `src/domain/page-analysis.test.ts`

**Interfaces:**
- Consumes: `normalizeUrl` (Task 2), unchanged.
- Produces:
  - `interface PageExtract { readonly title: string; readonly metaDescription: string; readonly headings: readonly string[]; readonly text: string }`
  - `extractPageContent(html: string): PageExtract`
  - `hasEnoughContent(extract: PageExtract): boolean`
  - `EXTRACT_TEXT_MAX: number` (6000), `MIN_TEXT_LENGTH: number` (200)

- [ ] **Step 1: Write the failing tests**

Append to `src/domain/page-analysis.test.ts`, and add `EXTRACT_TEXT_MAX`, `MIN_TEXT_LENGTH`, `extractPageContent`, `hasEnoughContent` to the existing import from `./page-analysis`:

```ts
const PAGE = `
  <!doctype html>
  <html lang="en">
    <head>
      <title>  Running shoes for flat feet  </title>
      <meta name="description" content="Arch support that actually holds up." />
      <style>body { color: red; }</style>
    </head>
    <body>
      <nav>Home Shop Contact</nav>
      <h1>Shoes built for flat arches</h1>
      <p>We fit runners who overpronate.</p>
      <h2>How we measure</h2>
      <script>window.analytics = 1;</script>
      <footer>All rights reserved</footer>
    </body>
  </html>
`;

describe('extractPageContent', () => {
  it('reads and trims the title', () => {
    expect(extractPageContent(PAGE).title).toBe('Running shoes for flat feet');
  });

  it('reads the meta description', () => {
    expect(extractPageContent(PAGE).metaDescription).toBe(
      'Arch support that actually holds up.',
    );
  });

  it('collects h1 to h3 in document order', () => {
    expect(extractPageContent(PAGE).headings).toEqual([
      'Shoes built for flat arches',
      'How we measure',
    ]);
  });

  it('keeps the body copy', () => {
    expect(extractPageContent(PAGE).text).toContain('We fit runners who overpronate.');
  });

  it('drops script, style, nav and footer content', () => {
    const { text } = extractPageContent(PAGE);

    expect(text).not.toContain('window.analytics');
    expect(text).not.toContain('color: red');
    expect(text).not.toContain('All rights reserved');
    expect(text).not.toContain('Home Shop Contact');
  });

  it('leaves no markup in the text', () => {
    expect(extractPageContent(PAGE).text).not.toMatch(/[<>]/);
  });

  it('collapses whitespace', () => {
    expect(extractPageContent('<p>a\n\n   b</p>').text).toBe('a b');
  });

  it('decodes the common HTML entities', () => {
    expect(extractPageContent('<p>Tom &amp; Jerry&nbsp;run</p>').text).toBe('Tom & Jerry run');
  });

  it('truncates very long pages', () => {
    const long = `<p>${'a'.repeat(EXTRACT_TEXT_MAX + 500)}</p>`;

    expect(extractPageContent(long).text).toHaveLength(EXTRACT_TEXT_MAX);
  });

  it('returns empty fields rather than throwing on markup it cannot parse', () => {
    expect(extractPageContent('')).toEqual({
      title: '',
      metaDescription: '',
      headings: [],
      text: '',
    });
  });

  it('reads a meta description written with content before name', () => {
    const html = '<meta content="Reversed order." name="description">';

    expect(extractPageContent(html).metaDescription).toBe('Reversed order.');
  });
});

describe('hasEnoughContent', () => {
  const enoughText = 'a'.repeat(MIN_TEXT_LENGTH);

  it('accepts a page with a title and enough text', () => {
    expect(
      hasEnoughContent({ title: 'A page', metaDescription: '', headings: [], text: enoughText }),
    ).toBe(true);
  });

  it('rejects a page with too little text', () => {
    expect(
      hasEnoughContent({
        title: 'A page',
        metaDescription: '',
        headings: [],
        text: 'a'.repeat(MIN_TEXT_LENGTH - 1),
      }),
    ).toBe(false);
  });

  it('rejects a page with no title', () => {
    expect(
      hasEnoughContent({ title: '', metaDescription: '', headings: [], text: enoughText }),
    ).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/page-analysis.test.ts`
Expected: FAIL — `extractPageContent is not exported` / not defined.

- [ ] **Step 3: Write the implementation**

Append to `src/domain/page-analysis.ts`:

```ts
export interface PageExtract {
  readonly title: string;
  readonly metaDescription: string;
  readonly headings: readonly string[];
  readonly text: string;
}

/** Enough context for the model without paying for a whole sitemap of tokens. */
export const EXTRACT_TEXT_MAX = 6000;

/** Below this, a page is chrome and no copy — analysing it would be inventing. */
export const MIN_TEXT_LENGTH = 200;

/** Elements whose text is navigation or code, never the page's message. */
const STRIPPED_ELEMENTS = ['script', 'style', 'noscript', 'nav', 'footer', 'svg', 'template'];

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function collapse(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function toPlainText(html: string): string {
  return collapse(decodeEntities(html.replace(/<[^>]+>/g, ' ')));
}

function stripElements(html: string): string {
  return STRIPPED_ELEMENTS.reduce(
    (acc, tag) => acc.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, 'gi'), ' '),
    html,
  );
}

/**
 * Pulls the readable parts out of raw HTML with regular expressions rather than a
 * DOM parser: at this scope it is accurate enough, it keeps the function pure,
 * and it adds no dependency.
 */
export function extractPageContent(html: string): PageExtract {
  const cleaned = stripElements(html);

  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  // `name` and `content` appear in either order in the wild.
  const metaMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);

  const headings = [...cleaned.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((match) => toPlainText(match[1]))
    .filter((heading) => heading !== '');

  return {
    title: toPlainText(titleMatch?.[1] ?? ''),
    metaDescription: collapse(decodeEntities(metaMatch?.[1] ?? '')),
    headings,
    text: toPlainText(cleaned).slice(0, EXTRACT_TEXT_MAX),
  };
}

/** Guards the analysis against pages that carry no message to analyse. */
export function hasEnoughContent(extract: PageExtract): boolean {
  return extract.title !== '' && extract.text.length >= MIN_TEXT_LENGTH;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/page-analysis.test.ts`
Expected: PASS.

Note: the `<title>` text is deliberately still part of `text` — it is signal, not chrome. If the truncation test fails by one or two characters, check that `collapse` runs before `.slice`, not after.

- [ ] **Step 5: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: extract readable page content from raw html`

---

### Task 4: `buildAnalysisPrompt` and `deriveUtmCampaignSlug`

**Files:**
- Modify: `src/domain/page-analysis.ts`
- Modify: `src/domain/page-analysis.test.ts`
- Modify: `src/domain/seo.ts:20,27-29,55-69` (remove `KEYWORD_RANGE`, `normalizeKeyword`, `buildSeoPrompt`)
- Modify: `src/domain/seo.test.ts` (drop the `normalizeKeyword` and `buildSeoPrompt` suites)

**Interfaces:**
- Consumes: `PageExtract` (Task 3); `SEO_TITLE_RANGE`, `SEO_DESCRIPTION_RANGE` from `@/domain/seo`; `slugifyUtmValue` from `@/domain/utm`.
- Produces:
  - `buildAnalysisPrompt(extract: PageExtract, url: string): string`
  - `deriveUtmCampaignSlug(url: string): string`
- Removes: `KEYWORD_RANGE`, `normalizeKeyword`, `buildSeoPrompt` from `@/domain/seo`. `SEO_TITLE_RANGE`, `SEO_DESCRIPTION_RANGE`, `countCharacters` and `getLengthVerdict` stay exactly as they are.

**From here the app stops typechecking** until Task 14 — `src/schemas/seo.ts` and `src/features/seo-generator/actions.ts` still import the removed symbols. That is expected; `npm test` stays green.

- [ ] **Step 1: Write the failing tests**

Append to `src/domain/page-analysis.test.ts`, adding `buildAnalysisPrompt` and `deriveUtmCampaignSlug` to the import, plus a new import line `import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from './seo';`:

```ts
describe('buildAnalysisPrompt', () => {
  const extract = {
    title: 'Running shoes for flat feet',
    metaDescription: 'Arch support that holds up.',
    headings: ['Shoes built for flat arches'],
    text: 'We fit runners who overpronate.',
  };

  const url = 'https://example.com/shoes';

  it('embeds the url', () => {
    expect(buildAnalysisPrompt(extract, url)).toContain(url);
  });

  it('embeds the page content', () => {
    expect(buildAnalysisPrompt(extract, url)).toContain('We fit runners who overpronate.');
  });

  it('names all four requested fields', () => {
    const prompt = buildAnalysisPrompt(extract, url);

    expect(prompt).toContain('description');
    expect(prompt).toContain('targetAudience');
    expect(prompt).toContain('seoTitle');
    expect(prompt).toContain('seoDescription');
  });

  it('states both character budgets so the model can respect them', () => {
    const prompt = buildAnalysisPrompt(extract, url);

    expect(prompt).toContain(String(SEO_TITLE_RANGE.max));
    expect(prompt).toContain(String(SEO_DESCRIPTION_RANGE.max));
  });

  it('asks the model to answer in the language of the page', () => {
    expect(buildAnalysisPrompt(extract, url)).toMatch(/language/i);
  });

  it('forbids inventing facts, which is the whole risk of this feature', () => {
    expect(buildAnalysisPrompt(extract, url)).toMatch(/never invent/i);
  });

  it('omits the optional lines when the page has no meta description or headings', () => {
    const bare = { title: 'A page', metaDescription: '', headings: [], text: 'Some copy.' };

    expect(buildAnalysisPrompt(bare, url)).not.toMatch(/existing meta description/i);
    expect(buildAnalysisPrompt(bare, url)).not.toMatch(/^headings:/im);
  });
});

describe('deriveUtmCampaignSlug', () => {
  it('slugifies the host and the path', () => {
    expect(deriveUtmCampaignSlug('https://example.com/running-shoes')).toBe(
      'example-com-running-shoes',
    );
  });

  it('drops a leading www', () => {
    expect(deriveUtmCampaignSlug('https://www.example.com/shoes')).toBe('example-com-shoes');
  });

  it('handles a bare host with no path', () => {
    expect(deriveUtmCampaignSlug('https://example.com/')).toBe('example-com');
  });

  it('drops a file extension', () => {
    expect(deriveUtmCampaignSlug('https://example.com/shoes.html')).toBe('example-com-shoes');
  });

  it('returns an empty string for an unparseable url instead of throwing', () => {
    expect(deriveUtmCampaignSlug('not a url')).toBe('');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/page-analysis.test.ts`
Expected: FAIL — `buildAnalysisPrompt is not a function`.

- [ ] **Step 3: Write the implementation**

Add to the top of `src/domain/page-analysis.ts`:

```ts
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from './seo';
import { slugifyUtmValue } from './utm';
```

Append:

```ts
/**
 * The analysis prompt. The page content is quoted verbatim and the model is told
 * not to go beyond it: a plausible invented description is the failure mode that
 * costs the user the most.
 */
export function buildAnalysisPrompt(extract: PageExtract, url: string): string {
  const lines: readonly (string | null)[] = [
    'You are a marketing analyst and SEO copywriter. You are given the readable content of one web page.',
    `Page URL: ${url}`,
    `Page title: ${extract.title}`,
    extract.metaDescription ? `Existing meta description: ${extract.metaDescription}` : null,
    extract.headings.length > 0 ? `Headings: ${extract.headings.join(' | ')}` : null,
    '',
    'Page content:',
    extract.text,
    '',
    'Return exactly these four fields:',
    '- description: what this page offers, in 1 to 3 sentences, factual.',
    '- targetAudience: who the page is aimed at and why — profile, need, buying context — in one short paragraph.',
    `- seoTitle: an SEO title between ${SEO_TITLE_RANGE.min} and ${SEO_TITLE_RANGE.max} characters.`,
    `- seoDescription: a meta description between ${SEO_DESCRIPTION_RANGE.min} and ${SEO_DESCRIPTION_RANGE.max} characters.`,
    '',
    'Rules:',
    '- Write every field in the language of the page content.',
    '- Never invent products, prices, guarantees or claims that are absent from the content above.',
    '- Plain text only: no surrounding quotes, no markdown, no emoji.',
    '- Never exceed the character budgets — a shorter result beats a truncated one.',
  ];

  return lines.filter((line): line is string => line !== null).join('\n');
}

/** Seeds `utm_campaign` on the detail page, the way the keyword used to. */
export function deriveUtmCampaignSlug(url: string): string {
  let parsed: URL;

  try {
    parsed = new URL(url);
  } catch {
    return '';
  }

  const host = parsed.hostname.replace(/^www\./i, '').replace(/\./g, ' ');
  const path = parsed.pathname.replace(/\.[a-z0-9]+$/i, '').replace(/\//g, ' ');

  return slugifyUtmValue(`${host} ${path}`);
}
```

- [ ] **Step 4: Delete the keyword-era code from `src/domain/seo.ts`**

Remove three exports and nothing else:
- `export const KEYWORD_RANGE: LengthRange = { min: 2, max: 80 };` (line 20)
- the whole `normalizeKeyword` function (lines 27-29)
- the whole `buildSeoPrompt` function (lines 55-69)

`LengthRange`, `SEO_TITLE_RANGE`, `SEO_DESCRIPTION_RANGE`, `NEAR_LIMIT_RATIO`, `LengthVerdict`, `countCharacters` and `getLengthVerdict` stay untouched.

- [ ] **Step 5: Delete the matching suites from `src/domain/seo.test.ts`**

Remove the entire `describe('normalizeKeyword', ...)` block and the entire `describe('buildSeoPrompt', ...)` block, and drop `buildSeoPrompt` and `normalizeKeyword` from the import at the top of the file. The `getLengthVerdict` and range suites stay.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npx vitest run src/domain/`
Expected: PASS. `src/domain/seo.test.ts` runs with fewer tests than before; `page-analysis.test.ts` is fully green.

- [ ] **Step 7: Checkpoint**

Run: `npm test`
Expected: `src/schemas/campaign.test.ts` still passes — it does not import the removed symbols. Everything in `src/domain/` passes.

Suggested message: `feat: build the page-analysis prompt and retire the keyword prompt`

---

### Task 5: Campaign domain contract

**Files:**
- Modify: `src/domain/campaign.ts` (whole file)
- Modify: `src/domain/campaign.test.ts` (whole file)

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `interface CampaignDraft { url: string; description: string; targetAudience: string; seoTitle: string; seoDescription: string }`
  - `type CampaignEdit = Omit<CampaignDraft, 'url'>` — the four editable fields
  - `normalizeCampaignDraft(draft: CampaignDraft): CampaignDraft`
  - `normalizeCampaignEdit(edit: CampaignEdit): CampaignEdit`
  - `CAMPAIGN_URL_MAX = 2000`, `CAMPAIGN_DESCRIPTION_MAX = 1000`, `CAMPAIGN_AUDIENCE_MAX = 1000`, `CAMPAIGN_SEO_TITLE_MAX = 200`, `CAMPAIGN_SEO_DESCRIPTION_MAX = 400`
- Removes: `CAMPAIGN_KEYWORD_MAX`, and the old names `CAMPAIGN_TITLE_MAX` / `CAMPAIGN_DESCRIPTION_MAX`-as-meta-description.

The rename matters: `CAMPAIGN_DESCRIPTION_MAX` used to mean the meta description. The model now holds two descriptions, so the SEO one takes an explicit name and the bare name goes to the page description.

- [ ] **Step 1: Write the failing tests**

Replace the whole contents of `src/domain/campaign.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
  normalizeCampaignDraft,
  normalizeCampaignEdit,
} from './campaign';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from './seo';

const draft = {
  url: 'https://example.com/shoes',
  description: 'A shop for runners with flat arches.',
  targetAudience: 'Runners who overpronate and have been injured before.',
  seoTitle: 'Best Running Shoes for Flat Feet',
  seoDescription: 'Compare arch support and price across shoes that suit flat feet.',
};

describe('normalizeCampaignDraft', () => {
  it('trims every field', () => {
    const result = normalizeCampaignDraft({
      url: '  https://example.com/shoes  ',
      description: '  A shop.  ',
      targetAudience: '  Runners.  ',
      seoTitle: '  Best shoes  ',
      seoDescription: '  A guide.  ',
    });

    expect(result).toEqual({
      url: 'https://example.com/shoes',
      description: 'A shop.',
      targetAudience: 'Runners.',
      seoTitle: 'Best shoes',
      seoDescription: 'A guide.',
    });
  });

  it('collapses newlines in the single-line SERP fields', () => {
    const result = normalizeCampaignDraft({
      ...draft,
      seoTitle: 'Best\nrunning   shoes',
      seoDescription: 'A guide\n\nto picking a pair.',
    });

    expect(result.seoTitle).toBe('Best running shoes');
    expect(result.seoDescription).toBe('A guide to picking a pair.');
  });

  it('keeps paragraph breaks out of the prose fields but trims them', () => {
    const result = normalizeCampaignDraft({
      ...draft,
      description: '  We fit runners.   They overpronate.  ',
    });

    expect(result.description).toBe('We fit runners. They overpronate.');
  });

  it('leaves an already clean draft untouched', () => {
    expect(normalizeCampaignDraft(draft)).toEqual(draft);
  });

  it('does not invent content for empty fields', () => {
    expect(
      normalizeCampaignDraft({
        url: '  ',
        description: '',
        targetAudience: '   ',
        seoTitle: '',
        seoDescription: '  ',
      }),
    ).toEqual({
      url: '',
      description: '',
      targetAudience: '',
      seoTitle: '',
      seoDescription: '',
    });
  });
});

describe('normalizeCampaignEdit', () => {
  it('normalises the four editable fields and carries no url', () => {
    const result = normalizeCampaignEdit({
      description: '  A shop.  ',
      targetAudience: '  Runners.  ',
      seoTitle: 'Best\nshoes',
      seoDescription: '  A guide.  ',
    });

    expect(result).toEqual({
      description: 'A shop.',
      targetAudience: 'Runners.',
      seoTitle: 'Best shoes',
      seoDescription: 'A guide.',
    });
  });
});

describe('storage ceilings', () => {
  /**
   * The SERP budgets are advisory — the meters warn but never block — so a draft
   * the meter merely flags as "over-limit" must still fit in the database.
   */
  it('sits above the advisory SERP budget for the title', () => {
    expect(CAMPAIGN_SEO_TITLE_MAX).toBeGreaterThan(SEO_TITLE_RANGE.max);
  });

  it('sits above the advisory SERP budget for the meta description', () => {
    expect(CAMPAIGN_SEO_DESCRIPTION_MAX).toBeGreaterThan(SEO_DESCRIPTION_RANGE.max);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/campaign.test.ts`
Expected: FAIL — `CAMPAIGN_SEO_TITLE_MAX` is not exported.

- [ ] **Step 3: Write the implementation**

Replace the whole contents of `src/domain/campaign.ts`:

```ts
/**
 * Campaign business rules. Pure by contract — no framework imports, no I/O.
 */

export interface CampaignDraft {
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
}

/** What the detail page can change. The source url is not editable. */
export type CampaignEdit = Omit<CampaignDraft, 'url'>;

/**
 * Hard ceilings for what we accept into the database. They are deliberately far
 * above the advisory SERP budgets in `seo.ts`: those budgets drive the meters,
 * which warn but never block, so an "over-limit" draft must still be savable.
 */
export const CAMPAIGN_URL_MAX = 2000;
export const CAMPAIGN_DESCRIPTION_MAX = 1000;
export const CAMPAIGN_AUDIENCE_MAX = 1000;
export const CAMPAIGN_SEO_TITLE_MAX = 200;
export const CAMPAIGN_SEO_DESCRIPTION_MAX = 400;

/** Every stored field is single-line prose, so no inner newline survives. */
function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeCampaignEdit(edit: CampaignEdit): CampaignEdit {
  return {
    description: collapseWhitespace(edit.description),
    targetAudience: collapseWhitespace(edit.targetAudience),
    seoTitle: collapseWhitespace(edit.seoTitle),
    seoDescription: collapseWhitespace(edit.seoDescription),
  };
}

export function normalizeCampaignDraft(draft: CampaignDraft): CampaignDraft {
  return {
    url: collapseWhitespace(draft.url),
    ...normalizeCampaignEdit(draft),
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/campaign.test.ts`
Expected: PASS.

- [ ] **Step 5: Checkpoint**

Run: `npx vitest run src/domain/`
Expected: PASS. `npm test` still reports failures in `src/schemas/campaign.test.ts`, which imports the old constant names — Task 6 fixes that.

Suggested message: `refactor: rework the campaign draft contract around url and audience`

---

### Task 6: Zod schemas

**Files:**
- Modify: `src/schemas/seo.ts` (whole file)
- Create: `src/schemas/seo.test.ts`
- Modify: `src/schemas/campaign.ts` (whole file)
- Modify: `src/schemas/campaign.test.ts` (whole file)

**Interfaces:**
- Consumes: `normalizeUrl` (Task 2); `normalizeCampaignDraft`, `normalizeCampaignEdit` and the five `CAMPAIGN_*_MAX` constants (Task 5).
- Produces:
  - `analyzeUrlSchema` → `{ url: string }`, the url already canonical
  - `pageAnalysisSchema` → `{ description, targetAudience, seoTitle, seoDescription }`, all non-empty
  - `saveCampaignSchema` → the five draft fields
  - `updateCampaignSchema` → `{ id }` plus the four editable fields
  - types `AnalyzeUrlInput`, `PageAnalysis`, `SaveCampaignInput`, `UpdateCampaignInput`

- [ ] **Step 1: Write the failing schema tests**

Create `src/schemas/seo.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { analyzeUrlSchema, pageAnalysisSchema } from './seo';

describe('analyzeUrlSchema', () => {
  it('canonicalises a bare host', () => {
    const result = analyzeUrlSchema.safeParse({ url: 'example.com/shoes' });

    expect(result.success && result.data.url).toBe('https://example.com/shoes');
  });

  it('turns a blocked address into a field error rather than an exception', () => {
    const result = analyzeUrlSchema.safeParse({ url: 'http://169.254.169.254' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/public web address/i);
  });

  it('rejects a non-http scheme', () => {
    expect(analyzeUrlSchema.safeParse({ url: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('rejects an empty submission', () => {
    expect(analyzeUrlSchema.safeParse({ url: '' }).success).toBe(false);
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(analyzeUrlSchema.safeParse({ url: null }).success).toBe(false);
    expect(analyzeUrlSchema.safeParse({ url: 42 }).success).toBe(false);
  });
});

describe('pageAnalysisSchema', () => {
  const analysis = {
    description: 'A shop for runners with flat arches.',
    targetAudience: 'Runners who overpronate.',
    seoTitle: 'Best Running Shoes for Flat Feet',
    seoDescription: 'Compare arch support and price.',
  };

  it('accepts a complete analysis', () => {
    expect(pageAnalysisSchema.safeParse(analysis).success).toBe(true);
  });

  it('rejects an empty field from the model', () => {
    expect(pageAnalysisSchema.safeParse({ ...analysis, targetAudience: '   ' }).success).toBe(
      false,
    );
  });

  it('rejects a missing field from the model', () => {
    expect(pageAnalysisSchema.safeParse({ ...analysis, description: undefined }).success).toBe(
      false,
    );
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/schemas/seo.test.ts`
Expected: FAIL — `analyzeUrlSchema` is not exported.

- [ ] **Step 3: Write `src/schemas/seo.ts`**

Replace the whole file:

```ts
import { z } from 'zod';

import { normalizeUrl } from '@/domain/page-analysis';

/** What the URL form submits. The transform hands back a canonical address. */
export const analyzeUrlSchema = z.object({
  url: z
    .string()
    .transform((raw) => normalizeUrl(raw))
    .refine((url): url is string => url !== null, {
      message: 'That does not look like a public web address.',
    }),
});

export type AnalyzeUrlInput = z.infer<typeof analyzeUrlSchema>;

/**
 * What Gemini must hand back. Lengths are not enforced here: the model
 * overshooting its budget is the meter's problem, not a hard failure — the user
 * edits the draft before saving it.
 */
export const pageAnalysisSchema = z.object({
  description: z.string().trim().min(1, 'The analysis came back without a description.'),
  targetAudience: z.string().trim().min(1, 'The analysis came back without an audience.'),
  seoTitle: z.string().trim().min(1, 'The analysis came back without a title.'),
  seoDescription: z.string().trim().min(1, 'The analysis came back without a meta description.'),
});

export type PageAnalysis = z.infer<typeof pageAnalysisSchema>;
```

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/schemas/seo.test.ts`
Expected: PASS.

- [ ] **Step 5: Write the failing campaign schema tests**

Replace the whole contents of `src/schemas/campaign.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import {
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
} from '@/domain/campaign';
import { SEO_TITLE_RANGE } from '@/domain/seo';

import { saveCampaignSchema, updateCampaignSchema } from './campaign';

const validDraft = {
  url: 'https://example.com/running-shoes',
  description: 'A shop fitting runners who overpronate.',
  targetAudience: 'Runners with flat arches who have been injured before.',
  seoTitle: 'Best Running Shoes for Flat Feet in 2026',
  seoDescription:
    'Compare cushioning, arch support and price across the running shoes that actually suit flat feet.',
};

const validEdit = {
  id: 'clx0000000000000000000000',
  description: validDraft.description,
  targetAudience: validDraft.targetAudience,
  seoTitle: validDraft.seoTitle,
  seoDescription: validDraft.seoDescription,
};

describe('saveCampaignSchema', () => {
  it('accepts a well-formed draft unchanged', () => {
    const result = saveCampaignSchema.safeParse(validDraft);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(validDraft);
  });

  it('normalises before storing', () => {
    const result = saveCampaignSchema.safeParse({
      ...validDraft,
      seoTitle: 'Best\nRunning Shoes',
      description: '  A   shop.  ',
    });

    expect(result.success && result.data.seoTitle).toBe('Best Running Shoes');
    expect(result.success && result.data.description).toBe('A shop.');
  });

  it('rejects a blank url', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, url: '   ' }).success).toBe(false);
  });

  it('rejects a title that is only whitespace', () => {
    const result = saveCampaignSchema.safeParse({ ...validDraft, seoTitle: '   ' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/title cannot be empty/i);
  });

  it('rejects an empty description', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, description: '' }).success).toBe(false);
  });

  it('rejects an empty target audience', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, targetAudience: '' }).success).toBe(
      false,
    );
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: null }).success).toBe(false);
    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: 42 }).success).toBe(false);
  });

  /** The meters warn past the SERP budget; they must never block the save. */
  it('still accepts a title the meter flags as over the SERP budget', () => {
    const overBudget = 'a'.repeat(SEO_TITLE_RANGE.max + 20);

    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: overBudget }).success).toBe(
      true,
    );
  });

  it('rejects a title past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_SEO_TITLE_MAX + 1);

    expect(saveCampaignSchema.safeParse({ ...validDraft, seoTitle: tooLong }).success).toBe(false);
  });

  it('rejects a meta description past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_SEO_DESCRIPTION_MAX + 1);

    expect(
      saveCampaignSchema.safeParse({ ...validDraft, seoDescription: tooLong }).success,
    ).toBe(false);
  });

  it('rejects a page description past the storage ceiling', () => {
    const tooLong = 'a'.repeat(CAMPAIGN_DESCRIPTION_MAX + 1);

    expect(saveCampaignSchema.safeParse({ ...validDraft, description: tooLong }).success).toBe(
      false,
    );
  });
});

describe('updateCampaignSchema', () => {
  it('accepts a well-formed edit', () => {
    const result = updateCampaignSchema.safeParse(validEdit);

    expect(result.success).toBe(true);
    expect(result.success && result.data).toEqual(validEdit);
  });

  it('requires an id', () => {
    expect(updateCampaignSchema.safeParse({ ...validEdit, id: '' }).success).toBe(false);
  });

  it('normalises the edited fields', () => {
    const result = updateCampaignSchema.safeParse({ ...validEdit, seoTitle: 'Best\nShoes' });

    expect(result.success && result.data.seoTitle).toBe('Best Shoes');
  });

  it('drops a url even when one is submitted, because it is not editable', () => {
    const result = updateCampaignSchema.safeParse({
      ...validEdit,
      url: 'https://attacker.example/',
    });

    expect(result.success).toBe(true);
    expect(result.success && 'url' in result.data).toBe(false);
  });
});
```

- [ ] **Step 6: Run to verify it fails**

Run: `npx vitest run src/schemas/campaign.test.ts`
Expected: FAIL — `updateCampaignSchema` is not exported.

- [ ] **Step 7: Write `src/schemas/campaign.ts`**

Replace the whole file:

```ts
import { z } from 'zod';

import {
  CAMPAIGN_AUDIENCE_MAX,
  CAMPAIGN_DESCRIPTION_MAX,
  CAMPAIGN_SEO_DESCRIPTION_MAX,
  CAMPAIGN_SEO_TITLE_MAX,
  CAMPAIGN_URL_MAX,
  normalizeCampaignDraft,
  normalizeCampaignEdit,
} from '@/domain/campaign';

/**
 * The four fields the detail page can change. Normalisation runs first so the
 * length checks measure the string we actually store, not the whitespace around it.
 */
const editableFields = {
  description: z
    .string()
    .min(1, 'The description cannot be empty.')
    .max(CAMPAIGN_DESCRIPTION_MAX, `Keep the description under ${CAMPAIGN_DESCRIPTION_MAX} characters.`),
  targetAudience: z
    .string()
    .min(1, 'The target audience cannot be empty.')
    .max(CAMPAIGN_AUDIENCE_MAX, `Keep the audience under ${CAMPAIGN_AUDIENCE_MAX} characters.`),
  seoTitle: z
    .string()
    .min(1, 'The SEO title cannot be empty.')
    .max(CAMPAIGN_SEO_TITLE_MAX, `Keep the title under ${CAMPAIGN_SEO_TITLE_MAX} characters.`),
  seoDescription: z
    .string()
    .min(1, 'The meta description cannot be empty.')
    .max(
      CAMPAIGN_SEO_DESCRIPTION_MAX,
      `Keep the meta description under ${CAMPAIGN_SEO_DESCRIPTION_MAX} characters.`,
    ),
};

/** What the draft editor submits. */
export const saveCampaignSchema = z
  .object({
    url: z.string(),
    description: z.string(),
    targetAudience: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
  })
  .transform(normalizeCampaignDraft)
  .pipe(
    z.object({
      url: z
        .string()
        .min(1, 'The source URL is missing.')
        .max(CAMPAIGN_URL_MAX, `Keep the URL under ${CAMPAIGN_URL_MAX} characters.`),
      ...editableFields,
    }),
  );

export type SaveCampaignInput = z.infer<typeof saveCampaignSchema>;

/**
 * What the detail page submits. `url` is deliberately absent: it is the key the
 * analysis was derived from, so an edit can never repoint a campaign elsewhere.
 */
export const updateCampaignSchema = z
  .object({
    id: z.string(),
    description: z.string(),
    targetAudience: z.string(),
    seoTitle: z.string(),
    seoDescription: z.string(),
  })
  .transform(({ id, ...edit }) => ({ id: id.trim(), ...normalizeCampaignEdit(edit) }))
  .pipe(
    z.object({
      id: z.string().min(1, 'The campaign is missing.'),
      ...editableFields,
    }),
  );

export type UpdateCampaignInput = z.infer<typeof updateCampaignSchema>;
```

- [ ] **Step 8: Run to verify it passes**

Run: `npx vitest run src/schemas/`
Expected: PASS.

- [ ] **Step 9: Checkpoint**

Run: `npm test`
Expected: PASS — the whole suite is green again, for the first time since Task 4.

Suggested message: `feat: validate url analysis and campaign updates with zod`

---

### Task 7: Page fetcher

**Files:**
- Create: `src/lib/page-fetcher.ts`

**Interfaces:**
- Consumes: `normalizeUrl` (Task 2).
- Produces:
  - `type PageFetchReason = 'invalid-url' | 'not-found' | 'unreachable' | 'timeout' | 'not-html'`
  - `class PageFetchError extends Error { readonly reason: PageFetchReason }`
  - `fetchPageHtml(url: string): Promise<string>`

No unit test: this file is pure I/O and error mapping, matching how `src/lib/gemini.ts` is treated. Its behaviour is exercised by hand in Task 15.

- [ ] **Step 1: Write the implementation**

Create `src/lib/page-fetcher.ts`:

```ts
import { normalizeUrl } from '@/domain/page-analysis';

const REQUEST_TIMEOUT_MS = 8_000;

/** A page bigger than this is a download, not copy worth analysing. */
const MAX_BYTES = 1_000_000;

const USER_AGENT =
  'Mozilla/5.0 (compatible; CampaignForge/1.0; +https://campaignforge.local/bot)';

/** Why a fetch failed, so callers can map it to a user-facing message. */
export type PageFetchReason =
  | 'invalid-url'
  | 'not-found'
  | 'unreachable'
  | 'timeout'
  | 'not-html';

export class PageFetchError extends Error {
  readonly reason: PageFetchReason;

  constructor(reason: PageFetchReason, message: string) {
    super(message);
    this.name = 'PageFetchError';
    this.reason = reason;
  }
}

/**
 * Downloads a public page as HTML text.
 *
 * The address is re-validated here even though the schema already did it: this is
 * the function that actually opens a socket, so it owns the SSRF guarantee rather
 * than inheriting it from whoever called it.
 */
export async function fetchPageHtml(url: string): Promise<string> {
  const safeUrl = normalizeUrl(url);

  if (safeUrl === null) {
    throw new PageFetchError('invalid-url', 'Refused to fetch a non-public address');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(safeUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });

    if (response.status === 404 || response.status === 410) {
      throw new PageFetchError('not-found', `Page returned ${response.status}`);
    }

    if (!response.ok) {
      throw new PageFetchError('unreachable', `Page returned ${response.status}`);
    }

    if (!(response.headers.get('content-type') ?? '').includes('text/html')) {
      throw new PageFetchError('not-html', 'Response is not an HTML document');
    }

    const html = await response.text();

    return html.slice(0, MAX_BYTES);
  } catch (error) {
    if (error instanceof PageFetchError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new PageFetchError('timeout', 'Page did not respond in time');
    }

    // DNS failure, refused connection, TLS error: all "we could not reach it".
    throw new PageFetchError(
      'unreachable',
      error instanceof Error ? error.message : String(error),
    );
  } finally {
    clearTimeout(timeout);
  }
}
```

- [ ] **Step 2: Verify it compiles in isolation**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep "page-fetcher" || echo "no page-fetcher errors"`
Expected: `no page-fetcher errors`. Other files will still report errors — that is the known mid-plan breakage.

- [ ] **Step 3: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: add a guarded page fetcher for url analysis`

---

### Task 8: `analyzeUrl` Server Action

**Files:**
- Modify: `src/features/seo-generator/state.ts` (whole file)
- Modify: `src/features/seo-generator/actions.ts` (whole file)

**Interfaces:**
- Consumes: `analyzeUrlSchema`, `pageAnalysisSchema` (Task 6); `fetchPageHtml`, `PageFetchError`, `PageFetchReason` (Task 7); `extractPageContent`, `hasEnoughContent`, `buildAnalysisPrompt` (Tasks 3-4); `generateJson`, `GeminiError`, `GeminiFailureReason` from `@/lib/gemini`.
- Produces:
  - `interface CampaignAnalysisDraft { url: string; description: string; targetAudience: string; seoTitle: string; seoDescription: string; generatedAt: number }`
  - `type AnalyzeUrlResult = { ok: true; data: CampaignAnalysisDraft } | { ok: false; error: string }`
  - `type AnalyzeUrlState`, `initialAnalyzeUrlState`
  - `analyzeUrl(previousState: AnalyzeUrlState, formData: FormData): Promise<AnalyzeUrlResult>`

- [ ] **Step 1: Rewrite the state module**

Replace the whole contents of `src/features/seo-generator/state.ts`:

```ts
export interface CampaignAnalysisDraft {
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  /** Lets the editor reset itself when a fresh analysis arrives. */
  generatedAt: number;
}

export type AnalyzeUrlResult =
  | { ok: true; data: CampaignAnalysisDraft }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type AnalyzeUrlState = AnalyzeUrlResult | { ok: false; error: null };

export const initialAnalyzeUrlState: AnalyzeUrlState = { ok: false, error: null };
```

- [ ] **Step 2: Rewrite the action**

Replace the whole contents of `src/features/seo-generator/actions.ts`:

```ts
'use server';

import { Type, type Schema } from '@google/genai';

import { buildAnalysisPrompt, extractPageContent, hasEnoughContent } from '@/domain/page-analysis';
import { GeminiError, generateJson, type GeminiFailureReason } from '@/lib/gemini';
import { PageFetchError, fetchPageHtml, type PageFetchReason } from '@/lib/page-fetcher';
import { analyzeUrlSchema, pageAnalysisSchema } from '@/schemas/seo';

import type { AnalyzeUrlResult, AnalyzeUrlState } from './state';

const RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    description: { type: Type.STRING },
    targetAudience: { type: Type.STRING },
    seoTitle: { type: Type.STRING },
    seoDescription: { type: Type.STRING },
  },
  required: ['description', 'targetAudience', 'seoTitle', 'seoDescription'],
};

/** Every way the analysis can fail, from the three layers it passes through. */
type AnalyzeFailureReason = PageFetchReason | 'too-thin' | GeminiFailureReason;

const FAILURE_MESSAGES: Record<AnalyzeFailureReason, string> = {
  'invalid-url': 'That does not look like a public web address.',
  'not-found': 'We could not find that page (404). Check the address.',
  unreachable: 'That page could not be reached.',
  timeout: 'The page took too long to answer.',
  'not-html': 'That link is not a web page we can read.',
  'too-thin': 'There is not enough readable text on that page to analyse.',
  quota: 'The analysis quota is exhausted for now. Try again later.',
  empty: 'The analysis returned nothing usable. Try again in a moment.',
  unavailable: 'The analyser is unavailable right now. Try again in a moment.',
};

export async function analyzeUrl(
  _previousState: AnalyzeUrlState,
  formData: FormData,
): Promise<AnalyzeUrlResult> {
  const parsed = analyzeUrlSchema.safeParse({ url: formData.get('url') });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { url } = parsed.data;

  try {
    const extract = extractPageContent(await fetchPageHtml(url));

    if (!hasEnoughContent(extract)) {
      return { ok: false, error: FAILURE_MESSAGES['too-thin'] };
    }

    const raw = await generateJson(buildAnalysisPrompt(extract, url), RESPONSE_SCHEMA);
    const analysis = pageAnalysisSchema.safeParse(JSON.parse(raw));

    if (!analysis.success) {
      return { ok: false, error: FAILURE_MESSAGES.empty };
    }

    return {
      ok: true,
      data: { url, ...analysis.data, generatedAt: Date.now() },
    };
  } catch (error) {
    if (error instanceof PageFetchError || error instanceof GeminiError) {
      return { ok: false, error: FAILURE_MESSAGES[error.reason] };
    }

    // Malformed JSON, or anything else we did not anticipate: log server-side,
    // hand the user a plain message, never a stack trace.
    console.error('analyzeUrl failed', error);
    return { ok: false, error: FAILURE_MESSAGES.unavailable };
  }
}
```

Note: `GeminiFailureReason` includes `'timeout'`, which `PageFetchReason` also declares. One key in `FAILURE_MESSAGES` covers both — the wording works either way.

- [ ] **Step 3: Verify these two files compile**

Run: `npx tsc --noEmit -p tsconfig.json 2>&1 | grep -E "seo-generator/(actions|state)" || echo "no action errors"`
Expected: `no action errors`. The two `seo-generator/components/` files still fail — Tasks 9 and 10 fix them.

- [ ] **Step 4: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: analyse a page url into campaign copy with gemini`

---

### Task 9: URL input panel

**Files:**
- Modify: `src/features/seo-generator/components/seo-generator-panel.tsx` (whole file)
- Modify: `src/app/page.tsx` (whole file)
- Modify: `src/app/layout.tsx:25,27`

**Interfaces:**
- Consumes: `analyzeUrl` (Task 8), `initialAnalyzeUrlState`, `AnalyzeUrlState`.
- Produces: renders `<CampaignDraftEditor draft={draft} />`, the component Task 10 creates at `../components/campaign-draft-editor`.

Tasks 9 and 10 are two halves of one screen: the panel will not compile until Task 10 exists. Run them back to back.

- [ ] **Step 1: Rewrite the panel**

Replace the whole contents of `src/features/seo-generator/components/seo-generator-panel.tsx`:

```tsx
'use client';

import { useActionState } from 'react';
import { Link2, LoaderCircle, Sparkles, TriangleAlert } from 'lucide-react';

import { SubmitButton } from '@/components/shared/submit-button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CAMPAIGN_URL_MAX } from '@/domain/campaign';

import { analyzeUrl } from '../actions';
import { initialAnalyzeUrlState } from '../state';
import { CampaignDraftEditor } from './campaign-draft-editor';

export function SeoGeneratorPanel() {
  const [state, formAction, isPending] = useActionState(analyzeUrl, initialAnalyzeUrlState);

  const error = state.ok ? null : state.error;
  const draft = state.ok ? state.data : null;
  const showDraft = Boolean(draft) && !isPending;
  const showEmptyState = !draft && !error && !isPending;

  return (
    <section className="grid gap-6">
      <form action={formAction} className="grid gap-2">
        <Label htmlFor="url">Page URL</Label>

        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="url"
            name="url"
            type="url"
            inputMode="url"
            placeholder="https://example.com/product"
            maxLength={CAMPAIGN_URL_MAX}
            autoComplete="url"
            required
            aria-describedby="url-hint"
            aria-invalid={error ? true : undefined}
            className="sm:flex-1"
          />
          <SubmitButton pendingLabel="Analysing…" className="sm:w-auto">
            <Sparkles aria-hidden="true" />
            Analyze
          </SubmitButton>
        </div>

        <p id="url-hint" className="text-xs text-muted-foreground">
          A public page we can read. Everything comes back in the language of that page.
        </p>
      </form>

      {/*
        Status only. The editor lives outside this region: its character meters change
        on every keystroke and would otherwise be announced continuously.
      */}
      <div role="status" aria-live="polite" className="empty:hidden">
        {isPending ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            Reading the page and drafting your copy… this takes a few seconds.
          </p>
        ) : null}

        {!isPending && error ? (
          <p className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}

        {showDraft ? (
          <p className="text-sm text-valid">Analysis ready — review and edit it below.</p>
        ) : null}
      </div>

      {showDraft && draft ? <CampaignDraftEditor key={draft.generatedAt} draft={draft} /> : null}

      {showEmptyState ? (
        <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-10 text-center">
          <Link2 className="size-5 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-medium">No analysis yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Paste the address of the page you want to promote. You will get a description,
            the audience it speaks to, and SEO copy you can edit before saving.
          </p>
        </div>
      ) : null}
    </section>
  );
}
```

- [ ] **Step 2: Rewrite the home page copy**

Replace the whole contents of `src/app/page.tsx`:

```tsx
import { SeoGeneratorPanel } from '@/features/seo-generator/components/seo-generator-panel';

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-20">
      <header className="mb-10 grid gap-3">
        <h1>From a page URL to campaign assets</h1>
        <p className="text-muted-foreground">
          Give it the page you want to promote. It reads the page, tells you what it
          offers and who it speaks to, then writes SEO copy sized for what search
          engines actually show.
        </p>
      </header>

      <SeoGeneratorPanel />
    </main>
  );
}
```

- [ ] **Step 3: Update the site metadata**

In `src/app/layout.tsx`, replace the title on line 25 and the description on line 27:

```ts
  title: "CampaignForge — from a page URL to campaign assets",
```

```ts
    "Analyse any page into an SEO title, a meta description, and tracked UTM links you can copy in one click.",
```

- [ ] **Step 4: Checkpoint**

Run: `npm test`
Expected: PASS. The build still fails on the missing `campaign-draft-editor` — Task 10 lands it.

Suggested message: `feat: take a page url instead of a keyword on the home screen`

---

### Task 10: Draft editor with four fields

**Files:**
- Create: `src/features/seo-generator/components/campaign-draft-editor.tsx`
- Delete: `src/features/seo-generator/components/seo-draft-editor.tsx`

**Interfaces:**
- Consumes: `CampaignAnalysisDraft` (Task 8); `saveCampaign` and `initialSaveCampaignState` from `@/features/campaigns/*` as they exist **after** Task 11.
- Produces: `CampaignDraftEditor({ draft }: { draft: CampaignAnalysisDraft })`, imported by Task 9's panel.

This component is written against the **Task 11** shape of `saveCampaign` — a form carrying `url`, `description`, `targetAudience`, `seoTitle`, `seoDescription`, and a `SavedCampaign` of `{ id, url }`. Until Task 11 lands, this file does not typecheck. That is expected: write it as specified and move on. Do **not** rewrite `src/features/campaigns/actions.ts` from inside this task — Task 11 owns that file.

- [ ] **Step 1: Create the editor**

Create `src/features/seo-generator/components/campaign-draft-editor.tsx`:

```tsx
'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SubmitButton } from '@/components/shared/submit-button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';
import { saveCampaign } from '@/features/campaigns/actions';
import { initialSaveCampaignState } from '@/features/campaigns/state';

import type { CampaignAnalysisDraft } from '../state';

interface CampaignDraftEditorProps {
  draft: CampaignAnalysisDraft;
}

/**
 * Editable view of an analysis, plus the save step. Mount it with
 * `key={draft.generatedAt}` so a fresh analysis replaces the local edits
 * instead of merging into them.
 */
export function CampaignDraftEditor({ draft }: CampaignDraftEditorProps) {
  const [description, setDescription] = useState(draft.description);
  const [targetAudience, setTargetAudience] = useState(draft.targetAudience);
  const [seoTitle, setSeoTitle] = useState(draft.seoTitle);
  const [seoDescription, setSeoDescription] = useState(draft.seoDescription);
  const [state, formAction] = useActionState(saveCampaign, initialSaveCampaignState);

  const error = state.ok ? null : state.error;
  const saved = state.ok ? state.data : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base leading-snug">Analysis of this page</CardTitle>
        <CardDescription>
          <a
            href={draft.url}
            target="_blank"
            rel="noreferrer noopener"
            className="font-mono text-xs underline underline-offset-4"
          >
            {draft.url}
          </a>
        </CardDescription>
        <CardDescription>
          Edit anything that does not fit your voice. The meters follow what search
          engines actually display — they advise, they never block a save.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="url" value={draft.url} />

        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <Label htmlFor="description">What this page offers</Label>
            <Textarea
              id="description"
              name="description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="target-audience">Target audience</Label>
            <Textarea
              id="target-audience"
              name="targetAudience"
              rows={3}
              value={targetAudience}
              onChange={(event) => setTargetAudience(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="seo-title">SEO title</Label>
            <Input
              id="seo-title"
              name="seoTitle"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              aria-describedby="seo-title-meter"
            />
            <CharacterMeter id="seo-title-meter" value={seoTitle} range={SEO_TITLE_RANGE} />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="seo-description">Meta description</Label>
            <Textarea
              id="seo-description"
              name="seoDescription"
              rows={4}
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              aria-describedby="seo-description-meter"
            />
            <CharacterMeter
              id="seo-description-meter"
              value={seoDescription}
              range={SEO_DESCRIPTION_RANGE}
            />
          </div>
        </CardContent>

        <CardFooter className="mt-6 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Saving…">Save campaign</SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {saved ? (
              <p className="flex items-center gap-2 text-sm text-valid">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Campaign saved.{' '}
                <Link
                  href={`/campaigns/${saved.id}`}
                  className="font-medium underline underline-offset-4"
                >
                  Open it
                </Link>
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
```

- [ ] **Step 2: Delete the old editor**

```bash
rm "src/features/seo-generator/components/seo-draft-editor.tsx"
```

- [ ] **Step 3: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: edit the four analysed fields before saving a campaign`

---

### Task 11: Campaign persistence actions

**Files:**
- Modify: `src/features/campaigns/state.ts` (whole file)
- Modify: `src/features/campaigns/actions.ts` (whole file)

**Interfaces:**
- Consumes: `saveCampaignSchema`, `updateCampaignSchema` (Task 6); `db` from `@/lib/db`.
- Produces:
  - `interface SavedCampaign { id: string; url: string }`
  - `SaveCampaignResult`, `SaveCampaignState`, `initialSaveCampaignState`
  - `UpdateCampaignResult`, `UpdateCampaignState`, `initialUpdateCampaignState`
  - `saveCampaign(previousState, formData): Promise<SaveCampaignResult>`
  - `updateCampaign(previousState, formData): Promise<UpdateCampaignResult>`

- [ ] **Step 1: Rewrite the state module**

Replace the whole contents of `src/features/campaigns/state.ts`:

```ts
export interface SavedCampaign {
  id: string;
  url: string;
}

export type SaveCampaignResult =
  | { ok: true; data: SavedCampaign }
  | { ok: false; error: string };

/** Pristine form: not a success, not an error yet. */
export type SaveCampaignState = SaveCampaignResult | { ok: false; error: null };

export const initialSaveCampaignState: SaveCampaignState = { ok: false, error: null };

export type UpdateCampaignResult =
  | { ok: true; data: { id: string } }
  | { ok: false; error: string };

export type UpdateCampaignState = UpdateCampaignResult | { ok: false; error: null };

export const initialUpdateCampaignState: UpdateCampaignState = { ok: false, error: null };
```

- [ ] **Step 2: Rewrite the actions**

Replace the whole contents of `src/features/campaigns/actions.ts`:

```ts
'use server';

import { revalidatePath } from 'next/cache';

import { db } from '@/lib/db';
import { saveCampaignSchema, updateCampaignSchema } from '@/schemas/campaign';

import type {
  SaveCampaignResult,
  SaveCampaignState,
  UpdateCampaignResult,
  UpdateCampaignState,
} from './state';

export async function saveCampaign(
  _previousState: SaveCampaignState,
  formData: FormData,
): Promise<SaveCampaignResult> {
  const parsed = saveCampaignSchema.safeParse({
    url: formData.get('url'),
    description: formData.get('description'),
    targetAudience: formData.get('targetAudience'),
    seoTitle: formData.get('seoTitle'),
    seoDescription: formData.get('seoDescription'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  try {
    const campaign = await db.campaign.create({
      data: parsed.data,
      select: { id: true, url: true },
    });

    revalidatePath('/campaigns');

    return { ok: true, data: campaign };
  } catch (error) {
    // Connection drop, constraint violation, anything else: log it server-side,
    // hand the user a plain message, never a stack trace.
    console.error('saveCampaign failed', error);
    return { ok: false, error: 'Could not save the campaign. Try again in a moment.' };
  }
}

export async function updateCampaign(
  _previousState: UpdateCampaignState,
  formData: FormData,
): Promise<UpdateCampaignResult> {
  const parsed = updateCampaignSchema.safeParse({
    id: formData.get('id'),
    description: formData.get('description'),
    targetAudience: formData.get('targetAudience'),
    seoTitle: formData.get('seoTitle'),
    seoDescription: formData.get('seoDescription'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id, ...fields } = parsed.data;

  try {
    await db.campaign.update({ where: { id }, data: fields, select: { id: true } });

    revalidatePath(`/campaigns/${id}`);
    revalidatePath('/campaigns');

    return { ok: true, data: { id } };
  } catch (error) {
    console.error('updateCampaign failed', error);
    return { ok: false, error: 'Could not save your changes. Try again in a moment.' };
  }
}
```

- [ ] **Step 3: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: persist and update url-analysed campaigns`

---

### Task 12: Inline edit form on the detail page

**Files:**
- Create: `src/features/campaigns/components/campaign-edit-form.tsx`

**Interfaces:**
- Consumes: `updateCampaign`, `initialUpdateCampaignState` (Task 11); `SEO_TITLE_RANGE`, `SEO_DESCRIPTION_RANGE`; `CharacterMeter`, `SubmitButton`.
- Produces: `CampaignEditFormProps { campaign: { id, description, targetAudience, seoTitle, seoDescription } }` and `CampaignEditForm`, used by Task 13.

- [ ] **Step 1: Create the form**

Create `src/features/campaigns/components/campaign-edit-form.tsx`:

```tsx
'use client';

import { useActionState, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { CharacterMeter } from '@/components/shared/character-meter';
import { SubmitButton } from '@/components/shared/submit-button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

import { updateCampaign } from '../actions';
import { initialUpdateCampaignState } from '../state';

export interface EditableCampaign {
  id: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
}

interface CampaignEditFormProps {
  campaign: EditableCampaign;
}

/** The same four fields as the draft editor, this time writing to an existing row. */
export function CampaignEditForm({ campaign }: CampaignEditFormProps) {
  const [description, setDescription] = useState(campaign.description);
  const [targetAudience, setTargetAudience] = useState(campaign.targetAudience);
  const [seoTitle, setSeoTitle] = useState(campaign.seoTitle);
  const [seoDescription, setSeoDescription] = useState(campaign.seoDescription);
  const [state, formAction] = useActionState(updateCampaign, initialUpdateCampaignState);

  const error = state.ok ? null : state.error;
  const saved = state.ok;

  return (
    <Card>
      <form action={formAction}>
        <input type="hidden" name="id" value={campaign.id} />

        <CardContent className="grid gap-6">
          <div className="grid gap-2">
            <Label htmlFor="edit-description">What this page offers</Label>
            <Textarea
              id="edit-description"
              name="description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-target-audience">Target audience</Label>
            <Textarea
              id="edit-target-audience"
              name="targetAudience"
              rows={3}
              value={targetAudience}
              onChange={(event) => setTargetAudience(event.target.value)}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-seo-title">SEO title</Label>
            <Input
              id="edit-seo-title"
              name="seoTitle"
              value={seoTitle}
              onChange={(event) => setSeoTitle(event.target.value)}
              aria-describedby="edit-seo-title-meter"
            />
            <CharacterMeter
              id="edit-seo-title-meter"
              value={seoTitle}
              range={SEO_TITLE_RANGE}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-seo-description">Meta description</Label>
            <Textarea
              id="edit-seo-description"
              name="seoDescription"
              rows={4}
              value={seoDescription}
              onChange={(event) => setSeoDescription(event.target.value)}
              aria-describedby="edit-seo-description-meter"
            />
            <CharacterMeter
              id="edit-seo-description-meter"
              value={seoDescription}
              range={SEO_DESCRIPTION_RANGE}
            />
          </div>
        </CardContent>

        <CardFooter className="mt-6 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {saved ? (
              <p className="flex items-center gap-2 text-sm text-valid">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Changes saved.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
```

- [ ] **Step 2: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: edit a saved campaign inline on its detail page`

---

### Task 13: Detail page wiring

**Files:**
- Modify: `src/features/campaigns/components/campaign-detail.tsx` (whole file)
- Modify: `src/app/campaigns/[id]/page.tsx:12-29,34-55`
- Modify: `src/features/utm-builder/components/utm-link-form.tsx:84-95,112-113`

**Interfaces:**
- Consumes: `CampaignEditForm`, `EditableCampaign` (Task 12); `deriveUtmCampaignSlug` (Task 4); `CampaignUtmLink` from `@/features/utm-builder/state`.
- Produces: `CampaignDetailData { id, url, description, targetAudience, seoTitle, seoDescription, createdAt, updatedAt, utmLinks }`.

- [ ] **Step 1: Rewrite the detail component**

Replace the whole contents of `src/features/campaigns/components/campaign-detail.tsx`:

```tsx
import { ExternalLink } from 'lucide-react';

import { deriveUtmCampaignSlug } from '@/domain/page-analysis';
import { UtmLinkForm } from '@/features/utm-builder/components/utm-link-form';
import { UtmLinkList } from '@/features/utm-builder/components/utm-link-list';
import type { CampaignUtmLink } from '@/features/utm-builder/state';

import { CampaignEditForm } from './campaign-edit-form';

export type { CampaignUtmLink };

export interface CampaignDetailData {
  id: string;
  url: string;
  description: string;
  targetAudience: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  updatedAt: Date;
  utmLinks: CampaignUtmLink[];
}

/** Fixed locale and zone so the server render and the client hydration agree. */
const formatDate = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

interface CampaignDetailProps {
  campaign: CampaignDetailData;
}

/**
 * `createdAt` is a Postgres default while `updatedAt` is stamped by the Prisma
 * client, so a freshly created row has two timestamps a few milliseconds apart.
 * Only a gap wider than this counts as a genuine edit.
 */
const EDIT_THRESHOLD_MS = 2_000;

export function CampaignDetail({ campaign }: CampaignDetailProps) {
  const wasEdited =
    campaign.updatedAt.getTime() - campaign.createdAt.getTime() > EDIT_THRESHOLD_MS;

  return (
    <div className="grid gap-10">
      <header className="grid gap-3">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <a
            href={campaign.url}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 font-mono text-xs underline underline-offset-4"
          >
            {campaign.url}
            <ExternalLink className="size-3" aria-hidden="true" />
          </a>
          <span aria-hidden="true">·</span>
          <time dateTime={campaign.createdAt.toISOString()} className="text-xs">
            saved {formatDate.format(campaign.createdAt)}
          </time>
          {wasEdited ? (
            <>
              <span aria-hidden="true">·</span>
              <time dateTime={campaign.updatedAt.toISOString()} className="text-xs">
                edited {formatDate.format(campaign.updatedAt)}
              </time>
            </>
          ) : null}
        </p>
        <h1>{campaign.seoTitle}</h1>
      </header>

      <section aria-labelledby="campaign-copy-heading" className="grid gap-4">
        <h2 id="campaign-copy-heading" className="text-lg">
          Campaign copy
        </h2>

        <CampaignEditForm campaign={campaign} />
      </section>

      <section aria-labelledby="utm-links-heading" className="grid gap-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="utm-links-heading" className="text-lg">
            Tracking links
          </h2>
          {campaign.utmLinks.length > 0 ? (
            <p className="text-sm text-muted-foreground">
              {campaign.utmLinks.length} {campaign.utmLinks.length === 1 ? 'link' : 'links'}
            </p>
          ) : null}
        </div>

        <UtmLinkForm
          campaignId={campaign.id}
          defaultBaseUrl={campaign.url}
          defaultUtmCampaign={deriveUtmCampaignSlug(campaign.url)}
        />

        <UtmLinkList links={campaign.utmLinks} campaignId={campaign.id} />
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Accept and use `defaultBaseUrl` in the UTM form**

In `src/features/utm-builder/components/utm-link-form.tsx`:

Replace the props interface (around line 84) with:

```tsx
interface UtmLinkFormProps {
  campaignId: string;
  /** The campaign's own page, so the common case needs no typing. */
  defaultBaseUrl: string;
  /** Slug of the campaign URL, used to seed utm_campaign. */
  defaultUtmCampaign: string;
}
```

Change the signature on line 94 to:

```tsx
export function UtmLinkForm({
  campaignId,
  defaultBaseUrl,
  defaultUtmCampaign,
}: UtmLinkFormProps) {
```

Change the `baseUrl` state initialiser on line 95 from `useState('')` to:

```tsx
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
```

In the reset effect (around lines 112-113), reset `baseUrl` to the default too, and add it to the dependency array:

```tsx
    setBaseUrl(defaultBaseUrl);
    setUtmCampaign(defaultUtmCampaign);
  }, [state, defaultBaseUrl, defaultUtmCampaign]);
```

- [ ] **Step 3: Select the new columns on the detail page**

In `src/app/campaigns/[id]/page.tsx`, change `generateMetadata`'s select and title:

```ts
  const campaign = await db.campaign.findUnique({
    where: { id },
    select: { seoTitle: true, seoDescription: true },
  });

  if (!campaign) {
    return { title: 'Campaign not found — CampaignForge' };
  }

  return {
    title: `${campaign.seoTitle} — CampaignForge`,
    description: campaign.seoDescription,
  };
```

And change the page query's `select` to replace `keyword: true` with the new columns:

```ts
    select: {
      id: true,
      url: true,
      description: true,
      targetAudience: true,
      seoTitle: true,
      seoDescription: true,
      createdAt: true,
      updatedAt: true,
      utmLinks: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          baseUrl: true,
          utmSource: true,
          utmMedium: true,
          utmCampaign: true,
          finalUrl: true,
          createdAt: true,
        },
      },
    },
```

- [ ] **Step 4: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: show and edit the analysed campaign on its detail page`

---

### Task 14: Campaign list

**Files:**
- Modify: `src/features/campaigns/components/campaign-list.tsx:6-13,29-43,55-57`
- Modify: `src/app/campaigns/page.tsx:17-23`

**Interfaces:**
- Consumes: nothing new.
- Produces: `CampaignListItem { id, url, seoTitle, seoDescription, createdAt, _count }`.

- [ ] **Step 1: Update the list item type**

In `src/features/campaigns/components/campaign-list.tsx`, replace the interface:

```tsx
export interface CampaignListItem {
  id: string;
  url: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  _count: { utmLinks: number };
}
```

- [ ] **Step 2: Show the host instead of the keyword**

Add this helper just below `formatDate`:

```tsx
/** The bare host reads better in a list than a full URL with its path and query. */
function toHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}
```

Then replace the keyword span (around line 56) with:

```tsx
                <span className="font-mono text-xs">{toHost(campaign.url)}</span>
```

- [ ] **Step 3: Update the empty state copy**

Replace the two lines inside the empty state (around lines 33-40):

```tsx
        <p className="max-w-sm text-sm text-muted-foreground">
          Analyse a page URL, edit what comes back, and save it — it will show up here.
        </p>
        <Link
          href="/"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          Analyse your first page
        </Link>
```

- [ ] **Step 4: Select `url` in the list query**

In `src/app/campaigns/page.tsx`, replace `keyword: true` with `url: true` inside the `select` block (line 19). Leave the rest of the query alone.

- [ ] **Step 5: Checkpoint**

Run: `npm test`
Expected: PASS.

Suggested message: `feat: list campaigns by their source page`

---

### Task 15: Full verification

**Files:** none — this task only runs and inspects.

- [ ] **Step 1: Confirm no keyword reference survives**

```bash
grep -rn "keyword\|KEYWORD" src --include='*.ts' --include='*.tsx' | grep -v generated
```

Expected: no output. Any hit is a file an earlier task missed — fix it before continuing.

- [ ] **Step 2: Confirm the domain layer stayed pure**

```bash
grep -nE "from '(next|@prisma|react)|@/lib/|fetch\(" src/domain/*.ts | grep -v test
```

Expected: no output.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`
Expected: PASS, every file.

- [ ] **Step 4: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 5: Production build**

Run: `npm run build`
Expected: success. This is the first point in the plan where the build is expected to pass.

- [ ] **Step 6: Exercise the real flow**

Start `npm run dev`, then walk through it in the browser:

1. Submit a real content-rich URL. Confirm the pending message appears, then four populated fields.
2. Submit `http://localhost:3000` — expect *"That does not look like a public web address."*
3. Submit `https://example.com/definitely-not-a-real-page-xyz` — expect the 404 message.
4. Submit `https://example.com` (a near-empty page) — expect the too-thin message.
5. Save a campaign, follow *Open it*, edit a field, save, and confirm the persisted change survives a reload.
6. Add a UTM link and confirm the base URL arrives prefilled with the campaign URL.
7. Narrow the viewport to 375px and confirm nothing overflows.
8. Tab through both forms and confirm focus stays visible.

- [ ] **Step 7: Report**

Report which of the eight checks passed, quoting the actual command output for Steps 3-5. Do not claim success for any check that was not run. Hand over the suggested commit messages from every checkpoint — the owner commits.

---

## Interface summary

Quick reference for anyone implementing a single task out of order.

| Symbol | Defined in | Task |
|---|---|---|
| `normalizeUrl(raw: string): string \| null` | `src/domain/page-analysis.ts` | 2 |
| `PageExtract`, `extractPageContent`, `hasEnoughContent`, `EXTRACT_TEXT_MAX`, `MIN_TEXT_LENGTH` | `src/domain/page-analysis.ts` | 3 |
| `buildAnalysisPrompt`, `deriveUtmCampaignSlug` | `src/domain/page-analysis.ts` | 4 |
| `CampaignDraft`, `CampaignEdit`, `normalizeCampaignDraft`, `normalizeCampaignEdit`, `CAMPAIGN_*_MAX` | `src/domain/campaign.ts` | 5 |
| `analyzeUrlSchema`, `pageAnalysisSchema` | `src/schemas/seo.ts` | 6 |
| `saveCampaignSchema`, `updateCampaignSchema` | `src/schemas/campaign.ts` | 6 |
| `PageFetchError`, `PageFetchReason`, `fetchPageHtml` | `src/lib/page-fetcher.ts` | 7 |
| `CampaignAnalysisDraft`, `AnalyzeUrlState`, `initialAnalyzeUrlState` | `src/features/seo-generator/state.ts` | 8 |
| `analyzeUrl` | `src/features/seo-generator/actions.ts` | 8 |
| `CampaignDraftEditor` | `src/features/seo-generator/components/campaign-draft-editor.tsx` | 10 |
| `SavedCampaign`, `initialSaveCampaignState`, `initialUpdateCampaignState` | `src/features/campaigns/state.ts` | 11 |
| `saveCampaign`, `updateCampaign` | `src/features/campaigns/actions.ts` | 11 |
| `CampaignEditForm`, `EditableCampaign` | `src/features/campaigns/components/campaign-edit-form.tsx` | 12 |
| `CampaignDetailData` | `src/features/campaigns/components/campaign-detail.tsx` | 13 |
| `CampaignListItem` | `src/features/campaigns/components/campaign-list.tsx` | 14 |
