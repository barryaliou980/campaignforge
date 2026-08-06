# CampaignForge

A small marketing tool that turns a product page into ready-to-use campaign assets.
Paste a URL and an AI reads the page, deriving a product description, a target
audience, and an SEO title and meta description you can edit before saving them as
a **campaign**. Each campaign can then hold multiple **UTM tracking links** built
with a guided form, and **ad variants** written to fit each platform's character
limits.

Built as a technical exercise to demonstrate agent-assisted development while keeping
full control of the produced code.

**Live demo:** https://campaignforge.vercel.app <!-- replace with your real URL -->

---

## Features

- **AI SEO generator** — a product URL is analysed into a description, a target
  audience, an SEO title (~60 chars) and a meta description (~155 chars), all
  editable before saving.
- **Campaign storage** — generated assets are persisted, listed, and editable.
- **UTM builder** — build and store tracking links per campaign; the final URL is
  assembled with properly encoded UTM parameters and can be copied in one click.
- **Ad variant generator** — generates Google Ads and Meta ad copy for a campaign,
  each variant already inside that platform's character limits, editable before
  saving.
- **Public read-only API** — `GET /api/campaigns` exposes stored campaigns as JSON.
- **Production-minded UX** — loading, error, empty, and success states; responsive,
  accessible layout.

## Tech stack

| Layer          | Choice                                             |
| -------------- | -------------------------------------------------- |
| Framework      | Next.js 16 (App Router, TypeScript)                |
| Data mutations | Server Actions (one read-only Route Handler)       |
| Database       | PostgreSQL (Neon) via Prisma ORM                   |
| AI             | Google Gemini (`gemini-3.6-flash`)                 |
| Tests          | Vitest                                             |
| Styling        | Tailwind CSS + shadcn/ui                           |
| Validation     | Zod                                                |
| Hosting        | Vercel                                             |

## Architecture

Feature-based structure, kept proportional to the project's size. Business logic is
isolated in a pure, framework-free layer.

```
src/
├── app/            # Routing and pages (compose features, no business logic)
│   └── api/
│       └── campaigns/  # GET /api/campaigns — public, read-only
├── features/       # One folder per feature: seo-generator, campaigns,
│   └── <feature>/  #   utm-builder, ad-generator — components/ + actions.ts
├── domain/         # Pure business logic (UTM URL building, SEO prompt) — no framework imports
├── schemas/        # Zod schemas shared by client and server
├── lib/            # db.ts (Prisma singleton), gemini.ts (AI client), utils.ts
└── components/
    ├── ui/         # shadcn/ui primitives (generated)
    └── shared/     # Reusable in-house components
```

Tests live in a top-level `tests/` tree that mirrors `src/`, so shipped code and
test code never interleave:

```
tests/
├── domain/     # Pure business rules
├── schemas/    # Zod schema behaviour
└── app/api/    # Route Handler, with the Prisma client mocked
```

**Data flow for a mutation:** a client form calls a Server Action, which validates
the input with Zod, applies the rule from `domain/`, persists it with Prisma, then
revalidates the affected path.

**Data model:** a `Campaign` (source URL, product description, target audience, SEO
title, SEO description) has many `UtmLink` records (base URL, UTM parameters,
computed final URL) and many `AdVariant` records (platform, headline, description,
call to action) — both one-to-many, both cascading on delete.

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

## Getting started

### Prerequisites

- Node.js 20+
- A PostgreSQL database (a free [Neon](https://neon.tech) project works)
- A [Google Gemini API key](https://aistudio.google.com/apikey)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# then fill in DATABASE_URL and GEMINI_API_KEY

# 3. Apply the database schema
npx prisma migrate dev

# 4. Start the dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Environment variables

| Variable         | Description                                   |
| ---------------- | --------------------------------------------- |
| `DATABASE_URL`   | PostgreSQL connection string (Neon pooler)    |
| `GEMINI_API_KEY` | Google Gemini API key                         |

## Scripts

| Command                   | Description                          |
| ------------------------- | ------------------------------------ |
| `npm run dev`             | Start the development server         |
| `npm run build`           | Production build                     |
| `npm test`                | Run the test suite (Vitest)          |
| `npm run test:watch`      | Run the test suite in watch mode     |
| `npm run lint`            | Run ESLint                           |
| `npm run typecheck`       | Type-check without emitting          |
| `npx prisma migrate dev`  | Create and apply a migration         |
| `npx prisma studio`       | Browse the database                  |

## Deployment

Deployed on Vercel. Set `DATABASE_URL` and `GEMINI_API_KEY` in the project's
environment variables, then connect the GitHub repo — Vercel builds and deploys on
every push to the main branch.

## License

Built for a technical assessment. Not licensed for production use.