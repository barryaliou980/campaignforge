# CampaignForge

A small marketing tool that turns a keyword into ready-to-use campaign assets.
Enter a keyword and an AI generates an SEO title and meta description you can edit
and save as a **campaign**. Each campaign can then hold multiple **UTM tracking
links** built with a guided form.

Built as a technical exercise to demonstrate agent-assisted development while keeping
full control of the produced code.

**Live demo:** https://campaignforge.vercel.app <!-- replace with your real URL -->

---

## Features

- **AI SEO generator** — a keyword produces an SEO title (~60 chars) and meta
  description (~155 chars), editable before saving.
- **Campaign storage** — generated assets are persisted and listed.
- **UTM builder** — build and store tracking links per campaign; the final URL is
  assembled with properly encoded UTM parameters and can be copied in one click.
- **Production-minded UX** — loading, error, empty, and success states; responsive,
  accessible layout.

## Tech stack

| Layer          | Choice                                             |
| -------------- | -------------------------------------------------- |
| Framework      | Next.js 15 (App Router, TypeScript)                |
| Data mutations | Server Actions (no REST API layer)                 |
| Database       | PostgreSQL (Neon) via Prisma ORM                   |
| AI             | Google Gemini (`gemini-2.0-flash`)                 |
| Styling        | Tailwind CSS + shadcn/ui                           |
| Validation     | Zod                                                |
| Hosting        | Vercel                                             |

## Architecture

Feature-based structure, kept proportional to the project's size. Business logic is
isolated in a pure, framework-free layer.

```
src/
├── app/            # Routing and pages (compose features, no business logic)
├── features/       # One folder per feature: seo-generator, campaigns, utm-builder
│   └── <feature>/  #   components/ + actions.ts (Server Actions)
├── domain/         # Pure business logic (UTM URL building, SEO prompt) — no framework imports
├── schemas/        # Zod schemas shared by client and server
├── lib/            # db.ts (Prisma singleton), gemini.ts (AI client), utils.ts
└── components/
    ├── ui/         # shadcn/ui primitives (generated)
    └── shared/     # Reusable in-house components
```

**Data flow for a mutation:** a client form calls a Server Action, which validates
the input with Zod, applies the rule from `domain/`, persists it with Prisma, then
revalidates the affected path.

**Data model:** a `Campaign` (keyword, SEO title, SEO description) has many
`UtmLink` records (base URL, UTM parameters, computed final URL) — a one-to-many
relation.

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
| `npm run lint`            | Run ESLint                           |
| `npx prisma migrate dev`  | Create and apply a migration         |
| `npx prisma studio`       | Browse the database                  |

## Deployment

Deployed on Vercel. Set `DATABASE_URL` and `GEMINI_API_KEY` in the project's
environment variables, then connect the GitHub repo — Vercel builds and deploys on
every push to the main branch.

## License

Built for a technical assessment. Not licensed for production use.