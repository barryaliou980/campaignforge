# CLAUDE.md

## Project

CampaignForge — a marketing tool. Features linked by a campaign: a product URL is
analysed by AI into a description, a target audience, an SEO title and a meta
description (a `Campaign`); each campaign can then hold multiple UTM tracking links
(`UtmLink`, one-to-many) and multiple ad variants (`AdVariant`, one-to-many).

## Stack

- Next.js 16, App Router, `src/` directory, TypeScript strict.
- Mutations (create/update/delete) via Server Actions only. Do NOT create REST routes for mutations.
- Read-only public data is exposed through a single Route Handler: `GET /api/campaigns`.
- Prisma ORM with PostgreSQL (Neon), connection string in `DATABASE_URL`.
- AI generation via Google Gemini (`@google/genai`, model `gemini-3.6-flash`), key in `GEMINI_API_KEY`. Do NOT use OpenAI.
- Tailwind CSS. shadcn/ui primitives live in `components/ui/`.
- Validation with Zod. Forms with `useActionState` and `useFormStatus`.

## Commands

- Dev server: `npm run dev`
- Production build: `npm run build`
- Lint: `npm run lint`
- Create/apply migration: `npx prisma migrate dev`
- Regenerate Prisma client: `npx prisma generate`
- Add a shadcn primitive: `npx shadcn@latest add <component>`

## Project layout

- `src/app/` — routing and pages. Pages compose features; keep logic out of them.
- `src/app/api/campaigns/route.ts` — read-only Route Handler exposing campaigns as JSON.
- `src/features/<feature>/` — one folder per feature (`seo-generator`, `campaigns`, `utm-builder`, `ad-generator`), each with `components/` and `actions.ts`.
- `tests/` — the whole test suite, mirroring `src/` (`tests/domain/`, `tests/schemas/`, `tests/app/api/`). No test files live under `src/`.
- `src/domain/` — pure business logic only. Files here must not import `next`, `prisma`, `react`, or call `fetch`.
- `src/schemas/` — Zod schemas shared between client and server.
- `src/lib/db.ts` — Prisma client singleton. Do NOT instantiate `new PrismaClient()` anywhere else.
- `src/lib/gemini.ts` — Gemini client wrapper.
- `src/components/shared/` — reusable in-house components. `src/components/ui/` is generated; do NOT edit it by hand.

## Architecture rules

- Put all business logic (UTM URL construction, SEO prompt building, length constraints) in `src/domain/` as pure functions.
- A Server Action only: validate input with Zod, call `domain/`, persist with Prisma, then `revalidatePath`. It contains no business logic.
- Use Server Actions for all writes. Use the `GET /api/campaigns` Route Handler only for read-only public access; it must never mutate data.
- The Route Handler reads through `src/lib/db.ts` and returns JSON. It selects only fields safe to expose; never return secrets or internal fields.
- Do NOT add repositories, use-cases, or dependency-inversion layers. Keep the architecture proportional to the project.
- When adding a feature: create a folder in `src/features/`, colocate its components and action, extract business logic into `src/domain/`, validate with a schema in `src/schemas/`.

## Code conventions

- Filenames in kebab-case. React components in PascalCase. Variables and functions in camelCase.
- Name Server Actions with a verb: `generateSeo`, `saveCampaign`, `createUtmLink`.
- No `any`. Add explicit types on exported function signatures.
- Server Components by default. Add `'use client'` only when state or interactivity is required.
- Server Actions start with `'use server'`, validate with Zod first, wrap logic in try/catch, and return a typed result (`{ ok: true, data } | { ok: false, error }`). Never throw raw errors to the client or expose stack traces.
- The Route Handler wraps its logic in try/catch and returns proper HTTP status codes (200 on success, 500 on failure) with a JSON body.
- Build UTM URLs with `URLSearchParams` to encode parameters.

## UX and accessibility

- Every async flow needs loading, error, success, and empty states. The AI call takes 2-4s; show a visible loading state during it.
- Mobile-first responsive layout.
- Every input has a linked `<label>`. Keep focus visible. Put `aria-live="polite"` on error and success regions. Maintain sufficient contrast.
- Do NOT use the default shadcn violet theme. Use an intentional palette and clear typographic hierarchy.

## Security

- Read secrets from environment variables only. Never hardcode or commit keys.
- Use `GEMINI_API_KEY` and `DATABASE_URL` server-side only. Never expose them to the client.
- The `GET /api/campaigns` endpoint is public: return only non-sensitive fields and never trust it as an auth boundary.
- Handle Gemini failures (timeout, quota, empty response) with a user-friendly message.

## Git

- Commit in small, logical units. Do NOT squash everything into one final commit; the history is reviewed.
- Write commits in English using Conventional Commits: `feat:`, `fix:`, `chore:`, `refactor:`, `docs:`, `style:`.
- chaque tache sur une branche a part et ne jamais commit je le ferai apres

## Data model

Source of truth is `prisma/schema.prisma`:

- `Campaign`: `id`, `url`, `description`, `targetAudience`, `seoTitle`, `seoDescription`, `createdAt`, `updatedAt`, `utmLinks[]`, `adVariants[]`.
- `UtmLink`: `id`, `campaignId` (FK, onDelete Cascade), `baseUrl`, `utmSource`, `utmMedium`, `utmCampaign`, `finalUrl`, `createdAt`.
- `AdVariant`: `id`, `campaignId` (FK, onDelete Cascade), `platform`, `headline`, `description`, `cta`, `createdAt`.

Change the schema only via a Prisma migration followed by `prisma generate`. Never edit the database by hand.


<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
