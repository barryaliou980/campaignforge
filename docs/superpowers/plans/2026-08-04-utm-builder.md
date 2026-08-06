# UTM Builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a guided form to each campaign detail page that builds, previews, stores, copies and deletes UTM tracking links.

**Architecture:** URL construction and value slugification live as pure functions in `src/domain/utm.ts`, imported by *both* the client form (for the live preview) and the Server Action (for validation and persistence) — one implementation, so the preview cannot drift from what is stored. A Zod schema in `src/schemas/utm.ts` owns shape and normalisation; the Server Action only validates, calls the domain, persists with Prisma, and revalidates.

**Tech Stack:** Next.js 16.3 (App Router), React 19.2, TypeScript strict, Zod 4.4, Prisma 7.9 (PostgreSQL), Tailwind v4, shadcn/ui, Vitest 4.1.

**Spec:** `docs/superpowers/specs/2026-08-04-utm-builder-design.md`

## Global Constraints

Every task's requirements implicitly include this section.

- **Never commit.** The project owner commits. Each task ends with verification, then stops. Do not run `git commit`, `git add`, `git push`, or `git checkout`.
- **Branch:** `feature/utm-builder`, already created and checked out. Working tree was clean at plan time.
- **`src/domain/` is pure.** Files there must not import `next`, `prisma`, `react`, or call `fetch`. This is what lets the client import them.
- **No `any`.** Explicit types on every exported function signature.
- **Server Components by default.** Add `'use client'` only where state or interactivity requires it.
- **Server Actions** start with `'use server'`, validate with Zod first, wrap I/O in try/catch, and return `{ ok: true, data } | { ok: false, error }`. Never throw raw errors or leak stack traces to the client.
- **Filenames kebab-case**, React components PascalCase, variables and functions camelCase.
- **Accessibility:** every input has a linked `<label>`; error and success regions carry `aria-live="polite"`.
- **Do not touch** `prisma/schema.prisma`, `src/components/ui/` (generated), or `README.md`/`CLAUDE.md`.
- **Verification commands** (run from the repo root — the directory name ends with a space, so quote it):
  - `npm test` — Vitest, must be green
  - `npx tsc --noEmit` — TypeScript strict, must be clean
  - `npm run lint` — ESLint, must be clean

---

## File Structure

| File | Responsibility |
|---|---|
| `src/domain/utm.ts` (create) | Pure: slugify a UTM value, normalise a base URL, build the final URL. |
| `src/domain/utm.test.ts` (create) | Unit tests for the above. |
| `src/schemas/utm.ts` (create) | Zod schemas: `createUtmLinkSchema`, `deleteUtmLinkSchema`. |
| `src/schemas/utm.test.ts` (create) | Unit tests for parsing and per-field issue paths. |
| `src/features/utm-builder/state.ts` (create) | Result and form-state types, plus the `CampaignUtmLink` shape. |
| `src/features/utm-builder/actions.ts` (create) | `createUtmLink`, `deleteUtmLink`. |
| `src/components/shared/copy-button.tsx` (create) | Reusable copy-to-clipboard button with status feedback. |
| `src/features/utm-builder/components/utm-link-form.tsx` (create) | The guided form plus live preview. |
| `src/features/utm-builder/components/utm-link-list.tsx` (create) | Existing links: copy and delete, with the empty state. |
| `src/features/campaigns/components/campaign-detail.tsx` (modify) | Swap the inert tracking-links markup for the two new components. |

---

## Task 1: Domain layer

**Files:**
- Create: `src/domain/utm.ts`
- Test: `src/domain/utm.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:
  - `UTM_VALUE_MAX: number` (100), `BASE_URL_MAX: number` (2000)
  - `interface UtmParams { utmSource: string; utmMedium: string; utmCampaign: string }`
  - `type BaseUrlError = 'empty' | 'invalid' | 'unsupported-scheme'`
  - `type BaseUrlResult = { ok: true; url: string } | { ok: false; reason: BaseUrlError }`
  - `slugifyUtmValue(raw: string): string`
  - `normalizeBaseUrl(raw: string): BaseUrlResult`
  - `buildUtmUrl(baseUrl: string, params: UtmParams): string`

- [ ] **Step 1: Write the failing test**

Create `src/domain/utm.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import {
  BASE_URL_MAX,
  UTM_VALUE_MAX,
  buildUtmUrl,
  normalizeBaseUrl,
  slugifyUtmValue,
} from './utm';

describe('slugifyUtmValue', () => {
  it('lowercases and hyphenates a multi-word value', () => {
    expect(slugifyUtmValue('  Newsletter  Interne ')).toBe('newsletter-interne');
  });

  it('keeps accented letters so non-english campaigns survive', () => {
    expect(slugifyUtmValue('Été 2026 !!')).toBe('été-2026');
  });

  it('drops punctuation and collapses the hyphens it leaves behind', () => {
    expect(slugifyUtmValue('Black Friday / Promo')).toBe('black-friday-promo');
  });

  it('collapses repeated hyphens', () => {
    expect(slugifyUtmValue('a---b')).toBe('a-b');
  });

  it('trims leading and trailing hyphens', () => {
    expect(slugifyUtmValue('--hello--')).toBe('hello');
  });

  it('keeps underscores and dots, which analytics tools accept', () => {
    expect(slugifyUtmValue('spring_sale.v2')).toBe('spring_sale.v2');
  });

  it('returns an empty string for whitespace-only input', () => {
    expect(slugifyUtmValue('   ')).toBe('');
  });

  it('returns an empty string when nothing survives slugification', () => {
    expect(slugifyUtmValue('!!!')).toBe('');
  });
});

describe('normalizeBaseUrl', () => {
  it('prefixes https when the scheme is missing', () => {
    expect(normalizeBaseUrl('shop.example.com/promo')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('leaves an https url untouched', () => {
    expect(normalizeBaseUrl('https://shop.example.com/promo')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('allows http', () => {
    expect(normalizeBaseUrl('http://localhost:3000/a/b')).toEqual({
      ok: true,
      url: 'http://localhost:3000/a/b',
    });
  });

  it('trims surrounding whitespace before parsing', () => {
    expect(normalizeBaseUrl('  https://shop.example.com/promo  ')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('rejects an empty value', () => {
    expect(normalizeBaseUrl('   ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('rejects a value the url parser cannot read', () => {
    expect(normalizeBaseUrl('not a url')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects ftp', () => {
    expect(normalizeBaseUrl('ftp://example.com/f')).toEqual({
      ok: false,
      reason: 'unsupported-scheme',
    });
  });

  it('rejects javascript, which must never reach a stored clickable url', () => {
    expect(normalizeBaseUrl('javascript:alert(1)')).toEqual({
      ok: false,
      reason: 'unsupported-scheme',
    });
  });
});

describe('buildUtmUrl', () => {
  const params = {
    utmSource: 'newsletter',
    utmMedium: 'email',
    utmCampaign: 'ete',
  };

  it('appends the three parameters to a bare url', () => {
    expect(buildUtmUrl('https://shop.example.com/promo', params)).toBe(
      'https://shop.example.com/promo?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('preserves an existing non-utm parameter', () => {
    expect(buildUtmUrl('https://shop.example.com/promo?ref=nl', params)).toBe(
      'https://shop.example.com/promo?ref=nl&utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('overwrites a pre-existing utm parameter in place', () => {
    expect(buildUtmUrl('https://shop.example.com/promo?utm_source=old', params)).toBe(
      'https://shop.example.com/promo?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('keeps the fragment at the very end', () => {
    expect(
      buildUtmUrl('https://shop.example.com/promo?ref=nl&utm_source=old#offre', params),
    ).toBe(
      'https://shop.example.com/promo?ref=nl&utm_source=newsletter&utm_medium=email&utm_campaign=ete#offre',
    );
  });

  it('percent-encodes accented values', () => {
    expect(
      buildUtmUrl('https://shop.example.com/promo', { ...params, utmSource: 'été' }),
    ).toBe(
      'https://shop.example.com/promo?utm_source=%C3%A9t%C3%A9&utm_medium=email&utm_campaign=ete',
    );
  });

  it('preserves the port and path', () => {
    expect(buildUtmUrl('http://localhost:3000/a/b', params)).toBe(
      'http://localhost:3000/a/b?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });
});

describe('limits', () => {
  it('caps a utm value at 100 characters', () => {
    expect(UTM_VALUE_MAX).toBe(100);
  });

  it('caps a base url at 2000 characters', () => {
    expect(BASE_URL_MAX).toBe(2000);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx vitest run src/domain/utm.test.ts`
Expected: FAIL — `Failed to resolve import "./utm"`.

- [ ] **Step 3: Write the implementation**

Create `src/domain/utm.ts`:

```ts
/**
 * UTM business rules: value slugification, base-URL normalisation and final-URL
 * construction.
 *
 * Pure by contract — no framework imports, no I/O — which is what lets the client
 * form compute its live preview with the exact functions the Server Action uses to
 * validate and store. One implementation, so the preview cannot lie.
 */

/** Analytics tools truncate long values; 100 is well past any sane campaign name. */
export const UTM_VALUE_MAX = 100;

/** Practical ceiling for a URL that still works everywhere. */
export const BASE_URL_MAX = 2000;

export interface UtmParams {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export type BaseUrlError = 'empty' | 'invalid' | 'unsupported-scheme';

export type BaseUrlResult = { ok: true; url: string } | { ok: false; reason: BaseUrlError };

const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

/** A stored tracking link is clickable and copyable, so nothing but the web schemes. */
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Turns free text into a stable UTM value: lowercase, hyphen-separated, punctuation
 * removed. Prevents "Email" and "email" reporting as two distinct mediums.
 *
 * Unicode letters survive — an accented campaign name is percent-encoded at
 * build time rather than mangled here.
 */
export function slugifyUtmValue(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, '-')
    .replace(/[^\p{L}\p{N}\-_.]/gu, '')
    .replace(/-{2,}/gu, '-')
    .replace(/^-+|-+$/gu, '');
}

/**
 * Accepts what a marketer actually pastes. A missing scheme is assumed to be
 * https rather than rejected; everything else must genuinely parse.
 */
export function normalizeBaseUrl(raw: string): BaseUrlResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  const candidate = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;

  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, reason: 'unsupported-scheme' };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Assembles the final tracking URL. Expects a base URL that already passed
 * `normalizeBaseUrl`.
 *
 * `url.searchParams` is a `URLSearchParams`, so encoding is handled for us, `set`
 * overwrites a same-named parameter in place while leaving the others alone, and
 * `toString()` re-emits any fragment last.
 */
export function buildUtmUrl(baseUrl: string, params: UtmParams): string {
  const url = new URL(baseUrl);

  url.searchParams.set('utm_source', params.utmSource);
  url.searchParams.set('utm_medium', params.utmMedium);
  url.searchParams.set('utm_campaign', params.utmCampaign);

  return url.toString();
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx vitest run src/domain/utm.test.ts`
Expected: PASS — 23 tests.

- [ ] **Step 5: Verify the whole suite and types, then stop**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npm test && npx tsc --noEmit && npm run lint`
Expected: all green. **Do not commit.**

---

## Task 2: Zod schemas

**Files:**
- Create: `src/schemas/utm.ts`
- Test: `src/schemas/utm.test.ts`

**Interfaces:**
- Consumes: `slugifyUtmValue`, `normalizeBaseUrl`, `UTM_VALUE_MAX`, `BASE_URL_MAX`, `BaseUrlError` from `@/domain/utm` (Task 1).
- Produces:
  - `createUtmLinkSchema` — output `{ campaignId: string; baseUrl: string; utmSource: string; utmMedium: string; utmCampaign: string }`, all normalised
  - `type CreateUtmLinkInput = z.infer<typeof createUtmLinkSchema>`
  - `deleteUtmLinkSchema` — output `{ id: string; campaignId: string }`
  - `type DeleteUtmLinkInput = z.infer<typeof deleteUtmLinkSchema>`

Note: `finalUrl` is deliberately **not** produced here. The Server Action calls `buildUtmUrl`, which keeps "validate with Zod, call domain, persist" intact.

- [ ] **Step 1: Write the failing test**

Create `src/schemas/utm.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { UTM_VALUE_MAX } from '@/domain/utm';

import { createUtmLinkSchema, deleteUtmLinkSchema } from './utm';

const valid = {
  campaignId: 'clx123',
  baseUrl: 'shop.example.com/promo',
  utmSource: 'Newsletter Interne',
  utmMedium: 'Email',
  utmCampaign: 'Été 2026',
};

/** The field a failed parse blamed, so the form can point at the right input. */
function firstIssuePath(result: z.ZodSafeParseResult<unknown>): string | undefined {
  return result.success ? undefined : result.error.issues[0]?.path[0]?.toString();
}

describe('createUtmLinkSchema', () => {
  it('normalises every field on the happy path', () => {
    const result = createUtmLinkSchema.safeParse(valid);

    expect(result.success).toBe(true);
    expect(result.data).toEqual({
      campaignId: 'clx123',
      baseUrl: 'https://shop.example.com/promo',
      utmSource: 'newsletter-interne',
      utmMedium: 'email',
      utmCampaign: 'été-2026',
    });
  });

  it('blames baseUrl when the url cannot be parsed', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: 'not a url' });

    expect(result.success).toBe(false);
    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames baseUrl when the scheme is not http or https', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: 'ftp://example.com' });

    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames baseUrl when it is empty', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: '  ' });

    expect(firstIssuePath(result)).toBe('baseUrl');
  });

  it('blames utmSource when it slugifies to nothing', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmSource: '!!!' });

    expect(firstIssuePath(result)).toBe('utmSource');
  });

  it('blames utmMedium when it is blank', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmMedium: '   ' });

    expect(firstIssuePath(result)).toBe('utmMedium');
  });

  it('blames utmCampaign when it is blank', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, utmCampaign: '' });

    expect(firstIssuePath(result)).toBe('utmCampaign');
  });

  it('rejects a utm value longer than the limit once slugified', () => {
    const result = createUtmLinkSchema.safeParse({
      ...valid,
      utmSource: 'a'.repeat(UTM_VALUE_MAX + 1),
    });

    expect(firstIssuePath(result)).toBe('utmSource');
  });

  it('accepts a utm value exactly at the limit', () => {
    const result = createUtmLinkSchema.safeParse({
      ...valid,
      utmSource: 'a'.repeat(UTM_VALUE_MAX),
    });

    expect(result.success).toBe(true);
  });

  it('rejects a missing campaignId', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, campaignId: '' });

    expect(firstIssuePath(result)).toBe('campaignId');
  });

  it('rejects non-string input from a forged submission', () => {
    const result = createUtmLinkSchema.safeParse({ ...valid, baseUrl: null });

    expect(result.success).toBe(false);
  });
});

describe('deleteUtmLinkSchema', () => {
  it('accepts an id and a campaignId', () => {
    const result = deleteUtmLinkSchema.safeParse({ id: 'link1', campaignId: 'clx123' });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ id: 'link1', campaignId: 'clx123' });
  });

  it('rejects an empty id', () => {
    expect(deleteUtmLinkSchema.safeParse({ id: '', campaignId: 'clx123' }).success).toBe(false);
  });

  it('rejects a missing campaignId', () => {
    expect(deleteUtmLinkSchema.safeParse({ id: 'link1' }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx vitest run src/schemas/utm.test.ts`
Expected: FAIL — `Failed to resolve import "./utm"`.

- [ ] **Step 3: Write the implementation**

Create `src/schemas/utm.ts`. The transform reports each problem with the field it belongs to, so the form can put the message under the right input:

```ts
import { z } from 'zod';

import {
  BASE_URL_MAX,
  type BaseUrlError,
  UTM_VALUE_MAX,
  normalizeBaseUrl,
  slugifyUtmValue,
} from '@/domain/utm';

/**
 * The domain reports *what* is wrong with a base URL; saying it to a human is a
 * presentation concern, so the wording lives here.
 */
const BASE_URL_MESSAGE: Record<BaseUrlError, string> = {
  empty: 'Enter the page this link should point to.',
  invalid: 'That does not look like a valid URL.',
  'unsupported-scheme': 'Only http and https links can be tracked.',
};

const UTM_LABEL = {
  utmSource: 'source',
  utmMedium: 'medium',
  utmCampaign: 'campaign',
} as const;

type UtmKey = keyof typeof UTM_LABEL;

const rawUtmLink = z.object({
  campaignId: z.string().min(1, 'The campaign is missing.'),
  baseUrl: z.string().max(BASE_URL_MAX, `Keep the URL under ${BASE_URL_MAX} characters.`),
  utmSource: z.string(),
  utmMedium: z.string(),
  utmCampaign: z.string(),
});

/**
 * What the builder form submits. Normalisation runs inside the transform so the
 * length checks measure the slug we actually store, not what was typed.
 */
export const createUtmLinkSchema = rawUtmLink.transform((raw, ctx) => {
  const base = normalizeBaseUrl(raw.baseUrl);

  if (!base.ok) {
    ctx.addIssue({
      code: 'custom',
      path: ['baseUrl'],
      message: BASE_URL_MESSAGE[base.reason],
    });

    return z.NEVER;
  }

  const slugs = {} as Record<UtmKey, string>;
  let failed = false;

  for (const key of Object.keys(UTM_LABEL) as UtmKey[]) {
    const slug = slugifyUtmValue(raw[key]);

    if (!slug) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `Enter a campaign ${UTM_LABEL[key]}.`,
      });
      failed = true;
      continue;
    }

    if (slug.length > UTM_VALUE_MAX) {
      ctx.addIssue({
        code: 'custom',
        path: [key],
        message: `Keep the ${UTM_LABEL[key]} under ${UTM_VALUE_MAX} characters.`,
      });
      failed = true;
      continue;
    }

    slugs[key] = slug;
  }

  if (failed) {
    return z.NEVER;
  }

  return {
    campaignId: raw.campaignId,
    baseUrl: base.url,
    utmSource: slugs.utmSource,
    utmMedium: slugs.utmMedium,
    utmCampaign: slugs.utmCampaign,
  };
});

export type CreateUtmLinkInput = z.infer<typeof createUtmLinkSchema>;

export const deleteUtmLinkSchema = z.object({
  id: z.string().min(1, 'The link is missing.'),
  campaignId: z.string().min(1, 'The campaign is missing.'),
});

export type DeleteUtmLinkInput = z.infer<typeof deleteUtmLinkSchema>;
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx vitest run src/schemas/utm.test.ts`
Expected: PASS — 14 tests.

If the "accepts a utm value exactly at the limit" case fails, check that `slugifyUtmValue` is applied *before* the length comparison — a value that shortens during slugification must be judged on its slug.

- [ ] **Step 5: Verify everything, then stop**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npm test && npx tsc --noEmit && npm run lint`
Expected: all green. **Do not commit.**

---

## Task 3: Feature state and Server Actions

**Files:**
- Create: `src/features/utm-builder/state.ts`
- Create: `src/features/utm-builder/actions.ts`

**Interfaces:**
- Consumes: `buildUtmUrl` from `@/domain/utm`; `createUtmLinkSchema`, `deleteUtmLinkSchema` from `@/schemas/utm`; `db` from `@/lib/db`.
- Produces:
  - `interface CampaignUtmLink { id, baseUrl, utmSource, utmMedium, utmCampaign, finalUrl: string; createdAt: Date }`
  - `type UtmField = 'baseUrl' | 'utmSource' | 'utmMedium' | 'utmCampaign'`
  - `type CreateUtmLinkResult`, `type CreateUtmLinkState`, `initialCreateUtmLinkState`
  - `type DeleteUtmLinkResult`, `type DeleteUtmLinkState`, `initialDeleteUtmLinkState`
  - `createUtmLink(previousState: CreateUtmLinkState, formData: FormData): Promise<CreateUtmLinkResult>`
  - `deleteUtmLink(previousState: DeleteUtmLinkState, formData: FormData): Promise<DeleteUtmLinkResult>`

These actions touch Prisma, so they get no unit test — the project has no database test harness, and inventing one is out of scope. They are verified by types, lint, and the manual check at the end of Task 6.

- [ ] **Step 1: Write the state types**

Create `src/features/utm-builder/state.ts`:

```ts
/** A stored tracking link as the detail page reads it. */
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

/**
 * `fieldErrors` extends the house `{ ok, error }` contract rather than replacing
 * it: a four-field form needs a message under each input, and the summary string
 * still feeds the `aria-live` region.
 */
export type CreateUtmLinkResult =
  | { ok: true; data: { id: string; finalUrl: string } }
  | { ok: false; error: string; fieldErrors?: Partial<Record<UtmField, string>> };

/** Pristine form: not a success, not an error yet. */
export type CreateUtmLinkState =
  | CreateUtmLinkResult
  | { ok: false; error: null; fieldErrors?: undefined };

export const initialCreateUtmLinkState: CreateUtmLinkState = {
  ok: false,
  error: null,
};

export type DeleteUtmLinkResult = { ok: true } | { ok: false; error: string };

export type DeleteUtmLinkState = DeleteUtmLinkResult | { ok: false; error: null };

export const initialDeleteUtmLinkState: DeleteUtmLinkState = { ok: false, error: null };
```

- [ ] **Step 2: Write the Server Actions**

Create `src/features/utm-builder/actions.ts`:

```ts
'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { buildUtmUrl } from '@/domain/utm';
import { db } from '@/lib/db';
import { createUtmLinkSchema, deleteUtmLinkSchema } from '@/schemas/utm';

import type {
  CreateUtmLinkResult,
  CreateUtmLinkState,
  DeleteUtmLinkResult,
  DeleteUtmLinkState,
  UtmField,
} from './state';

const UTM_FIELDS: readonly UtmField[] = ['baseUrl', 'utmSource', 'utmMedium', 'utmCampaign'];

/** The detail page owns the links; the list page shows a per-campaign count. */
function revalidateCampaign(campaignId: string): void {
  revalidatePath(`/campaigns/${campaignId}`);
  revalidatePath('/campaigns');
}

function toFieldErrors(error: z.ZodError): {
  error: string;
  fieldErrors: Partial<Record<UtmField, string>>;
} {
  const flattened = z.flattenError(error);
  const fieldErrors: Partial<Record<UtmField, string>> = {};

  for (const field of UTM_FIELDS) {
    const message = flattened.fieldErrors[field]?.[0];

    if (message) {
      fieldErrors[field] = message;
    }
  }

  // The summary keeps the aria-live region useful even when the blamed field is
  // one the form does not render, such as a forged campaignId.
  const summary =
    Object.values(fieldErrors)[0] ??
    error.issues[0]?.message ??
    'Check the form and try again.';

  return { error: summary, fieldErrors };
}

export async function createUtmLink(
  _previousState: CreateUtmLinkState,
  formData: FormData,
): Promise<CreateUtmLinkResult> {
  const parsed = createUtmLinkSchema.safeParse({
    campaignId: formData.get('campaignId'),
    baseUrl: formData.get('baseUrl'),
    utmSource: formData.get('utmSource'),
    utmMedium: formData.get('utmMedium'),
    utmCampaign: formData.get('utmCampaign'),
  });

  if (!parsed.success) {
    const { error, fieldErrors } = toFieldErrors(parsed.error);
    return { ok: false, error, fieldErrors };
  }

  const { campaignId, baseUrl, utmSource, utmMedium, utmCampaign } = parsed.data;
  const finalUrl = buildUtmUrl(baseUrl, { utmSource, utmMedium, utmCampaign });

  try {
    const duplicate = await db.utmLink.findFirst({
      where: { campaignId, finalUrl },
      select: { id: true },
    });

    if (duplicate) {
      return {
        ok: false,
        error: 'This tracking link already exists for this campaign.',
      };
    }

    const link = await db.utmLink.create({
      data: { campaignId, baseUrl, utmSource, utmMedium, utmCampaign, finalUrl },
      select: { id: true, finalUrl: true },
    });

    revalidateCampaign(campaignId);

    return { ok: true, data: link };
  } catch (error) {
    // Foreign-key violation on a forged campaignId, connection drop, anything
    // else: log it server-side, hand the user a plain message, never a stack trace.
    console.error('createUtmLink failed', error);
    return { ok: false, error: 'Could not save the tracking link. Try again in a moment.' };
  }
}

export async function deleteUtmLink(
  _previousState: DeleteUtmLinkState,
  formData: FormData,
): Promise<DeleteUtmLinkResult> {
  const parsed = deleteUtmLinkSchema.safeParse({
    id: formData.get('id'),
    campaignId: formData.get('campaignId'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0].message };
  }

  const { id, campaignId } = parsed.data;

  try {
    await db.utmLink.delete({ where: { id } });

    revalidateCampaign(campaignId);

    return { ok: true };
  } catch (error) {
    console.error('deleteUtmLink failed', error);
    return { ok: false, error: 'Could not delete that link. Try again in a moment.' };
  }
}
```

- [ ] **Step 3: Verify types and lint, then stop**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npm test && npx tsc --noEmit && npm run lint`
Expected: all green; the existing 37 tests still pass.

If `z.flattenError` is reported as missing, confirm the installed Zod is v4 (`node -e "console.log(require('zod/package.json').version)"` — expected `4.4.3`) before reaching for `error.flatten()`.

**Do not commit.**

---

## Task 4: Shared copy button

**Files:**
- Create: `src/components/shared/copy-button.tsx`

**Interfaces:**
- Consumes: `Button` from `@/components/ui/button`.
- Produces: `CopyButton({ value, label, disabled }: { value: string; label: string; disabled?: boolean })`

Used by both the form preview (Task 5) and each stored link (Task 6).

- [ ] **Step 1: Write the component**

Create `src/components/shared/copy-button.tsx`:

```tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, TriangleAlert } from 'lucide-react';

import { Button } from '@/components/ui/button';

type CopyStatus = 'idle' | 'copied' | 'error';

const RESET_DELAY_MS = 2000;

const STATUS_LABEL: Record<CopyStatus, string> = {
  idle: 'Copy',
  copied: 'Copied',
  error: 'Copy failed',
};

interface CopyButtonProps {
  value: string;
  /**
   * What is being copied, appended to the accessible name. A list of links must
   * not present a screen reader with a row of identical "Copy" buttons.
   */
  label: string;
  disabled?: boolean;
}

export function CopyButton({ value, label, disabled }: CopyButtonProps) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timeout.current), []);

  async function handleCopy(): Promise<void> {
    clearTimeout(timeout.current);

    try {
      // Absent outside a secure context; the throw is caught here rather than
      // pretending the copy worked.
      await navigator.clipboard.writeText(value);
      setStatus('copied');
    } catch {
      setStatus('error');
    }

    timeout.current = setTimeout(() => setStatus('idle'), RESET_DELAY_MS);
  }

  const Icon = status === 'copied' ? Check : status === 'error' ? TriangleAlert : Copy;

  return (
    <span className="inline-flex items-center">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleCopy}
        disabled={disabled}
      >
        <Icon aria-hidden="true" />
        {STATUS_LABEL[status]}
        <span className="sr-only"> {label}</span>
      </Button>

      <span role="status" aria-live="polite" className="sr-only">
        {status === 'copied' ? 'Copied to clipboard' : null}
        {status === 'error' ? 'Could not copy. Select the text and copy it manually.' : null}
      </span>
    </span>
  );
}
```

The visible word stays the first part of the accessible name (`Copy tracking link…`), which keeps voice-control users able to say what they see.

- [ ] **Step 2: Verify types and lint, then stop**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx tsc --noEmit && npm run lint`
Expected: clean. **Do not commit.**

---

## Task 5: The builder form

**Files:**
- Create: `src/features/utm-builder/components/utm-link-form.tsx`

**Interfaces:**
- Consumes: `buildUtmUrl`, `normalizeBaseUrl`, `slugifyUtmValue`, `BaseUrlError` from `@/domain/utm`; `createUtmLink` from `../actions`; `initialCreateUtmLinkState`, `UtmField` from `../state`; `CopyButton` (Task 4); `SubmitButton` from `@/components/shared/submit-button`; `Card*`, `Input`, `Label` from `@/components/ui/*`.
- Produces: `UtmLinkForm({ campaignId, defaultUtmCampaign }: { campaignId: string; defaultUtmCampaign: string })`

- [ ] **Step 1: Write the component**

Create `src/features/utm-builder/components/utm-link-form.tsx`:

```tsx
'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { Check, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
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
import { type BaseUrlError, buildUtmUrl, normalizeBaseUrl, slugifyUtmValue } from '@/domain/utm';

import { createUtmLink } from '../actions';
import { initialCreateUtmLinkState, type UtmField } from '../state';

/** Shown in place of the preview while the base URL is not usable yet. */
const BASE_URL_HINT: Record<BaseUrlError, string> = {
  empty: 'Enter a destination URL to see the tracking link.',
  invalid: 'That does not look like a valid URL yet.',
  'unsupported-scheme': 'Only http and https links can be tracked.',
};

interface FieldProps {
  id: string;
  name: UtmField;
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  error?: string;
  /** Shows the stored value when slugification changed what was typed. */
  normalized?: string;
}

function UtmFormField({
  id,
  name,
  label,
  value,
  onValueChange,
  placeholder,
  error,
  normalized,
}: FieldProps) {
  const errorId = `${id}-error`;
  const noteId = `${id}-note`;
  const showNote = Boolean(normalized) && normalized !== value;
  const describedBy =
    [error ? errorId : null, showNote ? noteId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {showNote ? (
        <p id={noteId} className="text-xs text-muted-foreground">
          Stored as <span className="font-mono">{normalized}</span>
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

interface UtmLinkFormProps {
  campaignId: string;
  /** Slug of the campaign keyword, used to seed utm_campaign. */
  defaultUtmCampaign: string;
}

/**
 * Guided builder for a tracking link. The preview runs the same pure functions the
 * Server Action uses, so what the user sees is exactly what gets stored.
 */
export function UtmLinkForm({ campaignId, defaultUtmCampaign }: UtmLinkFormProps) {
  const [baseUrl, setBaseUrl] = useState('');
  const [utmSource, setUtmSource] = useState('');
  const [utmMedium, setUtmMedium] = useState('');
  const [utmCampaign, setUtmCampaign] = useState(defaultUtmCampaign);
  const [state, formAction] = useActionState(createUtmLink, initialCreateUtmLinkState);

  const lastCreatedId = useRef<string | null>(null);

  useEffect(() => {
    if (!state.ok || state.data.id === lastCreatedId.current) {
      return;
    }

    lastCreatedId.current = state.data.id;
    setBaseUrl('');
    setUtmSource('');
    setUtmMedium('');
    setUtmCampaign(defaultUtmCampaign);
  }, [state, defaultUtmCampaign]);

  const error = state.ok ? null : state.error;
  const fieldErrors = state.ok ? undefined : state.fieldErrors;
  const created = state.ok ? state.data : null;

  const base = normalizeBaseUrl(baseUrl);
  const sourceSlug = slugifyUtmValue(utmSource);
  const mediumSlug = slugifyUtmValue(utmMedium);
  const campaignSlug = slugifyUtmValue(utmCampaign);

  const preview = base.ok
    ? buildUtmUrl(base.url, {
        utmSource: sourceSlug,
        utmMedium: mediumSlug,
        utmCampaign: campaignSlug,
      })
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Build a tracking link</CardTitle>
        <CardDescription>
          Values are lowercased and hyphenated so your analytics tool groups them as one
          source instead of several.
        </CardDescription>
      </CardHeader>

      <form action={formAction}>
        <input type="hidden" name="campaignId" value={campaignId} />

        <CardContent className="grid gap-6">
          <UtmFormField
            id="utm-base-url"
            name="baseUrl"
            label="Destination URL"
            value={baseUrl}
            onValueChange={setBaseUrl}
            placeholder="shop.example.com/promo"
            error={fieldErrors?.baseUrl}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <UtmFormField
              id="utm-source"
              name="utmSource"
              label="Source"
              value={utmSource}
              onValueChange={setUtmSource}
              placeholder="newsletter"
              error={fieldErrors?.utmSource}
              normalized={sourceSlug}
            />

            <UtmFormField
              id="utm-medium"
              name="utmMedium"
              label="Medium"
              value={utmMedium}
              onValueChange={setUtmMedium}
              placeholder="email"
              error={fieldErrors?.utmMedium}
              normalized={mediumSlug}
            />
          </div>

          <UtmFormField
            id="utm-campaign"
            name="utmCampaign"
            label="Campaign"
            value={utmCampaign}
            onValueChange={setUtmCampaign}
            placeholder="spring-sale"
            error={fieldErrors?.utmCampaign}
            normalized={campaignSlug}
          />

          <div className="grid gap-2 rounded-lg border bg-muted/40 p-4">
            <p className="text-xs font-medium text-muted-foreground">Preview</p>

            {preview ? (
              <>
                <p className="break-all font-mono text-xs">{preview}</p>
                <div>
                  <CopyButton value={preview} label="the previewed tracking link" />
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">{BASE_URL_HINT[base.reason]}</p>
            )}
          </div>
        </CardContent>

        <CardFooter className="mt-6 flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SubmitButton pendingLabel="Adding…">Add tracking link</SubmitButton>

          <div role="status" aria-live="polite" className="empty:hidden">
            {error ? (
              <p className="flex items-start gap-2 text-sm text-destructive">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {error}
              </p>
            ) : null}

            {created ? (
              <p className="flex items-center gap-2 text-sm text-valid">
                <Check className="size-4 shrink-0" aria-hidden="true" />
                Tracking link added.
              </p>
            ) : null}
          </div>
        </CardFooter>
      </form>
    </Card>
  );
}
```

Note: the preview is recomputed on render rather than memoised. The three functions are string operations on short inputs; `useMemo` here would cost more than it saves.

- [ ] **Step 2: Verify types and lint, then stop**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npx tsc --noEmit && npm run lint`
Expected: clean.

If TypeScript rejects the `state.fieldErrors` access, re-check `CreateUtmLinkState` in Task 3 — the pristine variant must declare `fieldErrors?: undefined` for the union to narrow cleanly after `state.ok ? … : …`. **Do not commit.**

---

## Task 6: The link list and page wiring

**Files:**
- Create: `src/features/utm-builder/components/utm-link-list.tsx`
- Modify: `src/features/campaigns/components/campaign-detail.tsx` (remove the local `CampaignUtmLink` interface at lines 7-15; replace the tracking-links section at lines 85-120)

**Interfaces:**
- Consumes: `CampaignUtmLink`, `initialDeleteUtmLinkState` from `../state`; `deleteUtmLink` from `../actions`; `CopyButton` (Task 4); `UtmLinkForm` (Task 5); `SubmitButton`, `Button`.
- Produces: `UtmLinkList({ links }: { links: CampaignUtmLink[] })`

- [ ] **Step 1: Write the list component**

Create `src/features/utm-builder/components/utm-link-list.tsx`:

```tsx
'use client';

import { useActionState } from 'react';
import { Link2, Trash2, TriangleAlert } from 'lucide-react';

import { CopyButton } from '@/components/shared/copy-button';
import { Button } from '@/components/ui/button';

import { deleteUtmLink } from '../actions';
import { type CampaignUtmLink, initialDeleteUtmLinkState } from '../state';

interface UtmLinkRowProps {
  link: CampaignUtmLink;
  campaignId: string;
}

/**
 * Its own component so each row can hold its own action state: a failed delete
 * must be announced next to the row it belongs to, not at the top of the list.
 */
function UtmLinkRow({ link, campaignId }: UtmLinkRowProps) {
  const [state, formAction] = useActionState(deleteUtmLink, initialDeleteUtmLinkState);
  const error = state.ok ? null : state.error;
  const description = `${link.utmSource} · ${link.utmMedium} · ${link.utmCampaign}`;

  return (
    <li className="grid gap-3 rounded-lg border bg-card p-4 text-sm">
      <div className="grid gap-1">
        <p className="break-all font-mono text-xs">{link.finalUrl}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <CopyButton value={link.finalUrl} label={`the ${description} tracking link`} />

        {/* No confirm() — a native modal blocks the page and every event after it. */}
        <form action={formAction}>
          <input type="hidden" name="id" value={link.id} />
          <input type="hidden" name="campaignId" value={campaignId} />
          <Button type="submit" variant="ghost" size="sm">
            <Trash2 aria-hidden="true" />
            Delete
            <span className="sr-only"> the {description} tracking link</span>
          </Button>
        </form>
      </div>

      <div role="status" aria-live="polite" className="empty:hidden">
        {error ? (
          <p className="flex items-start gap-2 text-xs text-destructive">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            {error}
          </p>
        ) : null}
      </div>
    </li>
  );
}

interface UtmLinkListProps {
  links: CampaignUtmLink[];
  campaignId: string;
}

export function UtmLinkList({ links, campaignId }: UtmLinkListProps) {
  if (links.length === 0) {
    return (
      <div className="grid justify-items-center gap-2 rounded-lg border border-dashed p-8 text-center">
        <Link2 className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">No tracking links yet</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          Build one with the form above and it will be listed here.
        </p>
      </div>
    );
  }

  return (
    <ul className="grid gap-3">
      {links.map((link) => (
        <UtmLinkRow key={link.id} link={link} campaignId={campaignId} />
      ))}
    </ul>
  );
}
```

Note the `campaignId` prop added to `UtmLinkListProps` — the delete action needs it to revalidate the right path, and the row cannot derive it from the link.

- [ ] **Step 2: Wire it into the detail page**

Modify `src/features/campaigns/components/campaign-detail.tsx`.

Replace the import block and the local `CampaignUtmLink` interface (lines 1-24) with:

```tsx
import { CharacterMeter } from '@/components/shared/character-meter';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';
import { slugifyUtmValue } from '@/domain/utm';
import { UtmLinkForm } from '@/features/utm-builder/components/utm-link-form';
import { UtmLinkList } from '@/features/utm-builder/components/utm-link-list';
import type { CampaignUtmLink } from '@/features/utm-builder/state';

export type { CampaignUtmLink };

export interface CampaignDetailData {
  id: string;
  keyword: string;
  seoTitle: string;
  seoDescription: string;
  createdAt: Date;
  utmLinks: CampaignUtmLink[];
}
```

The `Link2` import goes away — the empty state moved into `UtmLinkList`.

Then replace the whole tracking-links `<section>` (lines 85-120 in the original file) with:

```tsx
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
          defaultUtmCampaign={slugifyUtmValue(campaign.keyword)}
        />

        <UtmLinkList links={campaign.utmLinks} campaignId={campaign.id} />
      </section>
```

- [ ] **Step 3: Verify the build**

Run: `cd "/Users/aliou/Documents/Test Digitad " && npm test && npx tsc --noEmit && npm run lint`
Expected: all green.

If `campaign-detail.tsx` still imports `Link2` after the edit, ESLint flags it as unused — remove it.

- [ ] **Step 4: Manual check against a real database**

This is the only step that exercises Prisma, so it matters.

Run: `cd "/Users/aliou/Documents/Test Digitad " && npm run dev`, then open a campaign at `http://localhost:3000/campaigns`, pick one, and confirm:

1. The form shows with `utm_campaign` prefilled from the campaign keyword, slugified.
2. Typing `shop.example.com/promo?ref=nl#offre` plus source `Newsletter Interne`, medium `Email` previews
   `https://shop.example.com/promo?ref=nl&utm_source=newsletter-interne&utm_medium=email&utm_campaign=<keyword-slug>#offre`,
   and the "Stored as" note appears under Source.
3. Submitting adds the link to the list below without a full page reload, and the form clears except for the prefilled campaign.
4. Submitting the identical values again is refused with "This tracking link already exists for this campaign."
5. Copy on a stored link puts the URL on the clipboard and the button reads "Copied" for two seconds.
6. Delete removes the row, and the link count in the heading and on `/campaigns` both drop.
7. Submitting with an empty destination URL puts "Enter the page this link should point to." under that input, and the summary in the footer region.
8. At a 375px viewport the form stays single-column and no element overflows horizontally.

- [ ] **Step 5: Report and stop**

Summarise what was verified and what the manual pass showed. **Do not commit** — the project owner commits.

---

## Self-Review

**Spec coverage:** every spec section maps to a task — domain (1), schemas (2), state and actions incl. duplicate rejection and delete (3), copy button (4), form with live preview and prefill (5), list, delete rows, empty state and page wiring (6), tests (1 and 2), manual verification (6).

**Type consistency:** `slugifyUtmValue` / `normalizeBaseUrl` / `buildUtmUrl` / `BaseUrlError` / `UtmParams` / `UTM_VALUE_MAX` / `BASE_URL_MAX` are spelled identically in tasks 1, 2, 5 and 6. `CampaignUtmLink` is defined once in Task 3 and consumed in 6. `CreateUtmLinkState` carries `fieldErrors?: undefined` on the pristine variant, which Task 5 relies on when reading `state.fieldErrors`.

**Deviation from the spec, resolved here:** `UtmLinkList` takes `campaignId` in addition to `links`; the spec listed only `links`, but `deleteUtmLink` needs the campaign to revalidate its path.

**Known limitation carried from the spec:** duplicate rejection is application-level, not a unique index. Two exactly simultaneous submissions could both pass the `findFirst` check. Hardening needs a migration adding `@@unique([campaignId, finalUrl])` plus `P2002` handling — out of scope.
