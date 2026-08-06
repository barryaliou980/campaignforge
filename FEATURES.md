# Features

Tracking table for CampaignForge development. Source: `README.md` (feature list) and
`CLAUDE.md` (architecture and constraints). One feature = one branch.

| Feature | Description | Status | Clarifications | Branch | PR |
|---|---|---|---|---|---|
| AI SEO generator | A keyword generates an SEO title (~60 chars) and meta description (~155 chars) via Gemini, editable before saving | done | Keyword 2–80 chars, required. Prompt building and length rules live in `src/domain/seo.ts` (pure). Gemini answers in the keyword's own language. Result lands in an editable form with live character meters (ideal / near-limit / over). Failures (timeout, quota, empty, no API key) surface a user-facing message in an `aria-live` region, never a stack trace. Save button is out of scope — it ships with Campaign storage. | feature/ai-seo-generator | — |
| Campaign storage | Persist a generated campaign and list existing campaigns | done | Save button lives in the draft editor; `saveCampaign` validates with Zod, normalises through `src/domain/campaign.ts`, persists via Prisma, then `revalidatePath('/campaigns')`. SERP budgets stay advisory — an over-budget title still saves; only the storage ceilings (200 / 400 chars) reject. `/campaigns` lists newest first, `force-dynamic`, with loading skeleton, `error.tsx` and empty state. Header nav added for orientation. Duplicate saves are allowed (no dedupe). | feature/campaign-storage | — |
| Campaign detail page | Per-campaign page showing its SEO assets and its UTM links | todo | | | |
| UTM builder | Guided form building and storing a tracking link per campaign, with encoded final URL and one-click copy | todo | | | |
| Public campaigns API | Read-only `GET /api/campaigns` Route Handler returning safe fields as JSON | todo | | | |
| UX & accessibility polish | Final pass: responsive check, focus order, empty states, contrast audit | todo | | | |

## Notes

- The palette, typography scale and focus styles already landed with the foundation
  commit (`src/app/globals.css`), so the final polish pass is a review rather than a build.
- Features build on each other (detail page needs storage, UTM builder needs the detail
  page), so each branch is cut from the previous one rather than from `main`.
- Nothing is committed by the agent — each feature stops at "ready to commit".
