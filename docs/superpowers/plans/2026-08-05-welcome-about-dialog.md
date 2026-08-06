# Welcome / about dialog — implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a first-time visitor one modal on `/` explaining what CampaignForge does and its three steps, dismissible for good, and reachable afterwards from an `About` item in the site header.

**Architecture:** One self-contained client component, `AboutDialog`, owns its open state, its trigger and its first-visit logic; `SiteHeader` only mounts it. Persistence is a single `localStorage` key written whenever the dialog closes. The modal mechanics come from the shadcn `Dialog` primitive (Radix), so focus trap, `Esc`, scroll lock and `aria-modal` are not hand-rolled.

**Tech Stack:** Next.js 16 App Router, React 19, `radix-ui` 1.6.7 (already a dependency), shadcn CLI (style `radix-nova`), Tailwind CSS 4, `lucide-react`.

## Global Constraints

- **No commits.** The CLAUDE.md rule is `ne jamais commit, je le ferai apres`. No task ends with `git commit`. Work stays uncommitted on `feature/welcome-dialog` for the user to review and commit.
- **No tests.** Explicitly requested by the user for this feature. The vitest suite has no jsdom environment and none is added. Verification is `lint` + `typecheck` + `build` + a browser pass.
- **`src/components/ui/` is generated, never hand-edited.** The dialog primitive is produced by the shadcn CLI. Any restyling goes in the unlayered block at the bottom of `src/app/globals.css`, alongside the existing `card` / `input` / `label` overrides.
- **Filenames kebab-case, React components PascalCase, no `any`, explicit types on exported signatures.**
- **`'use client'` only where interactivity requires it.**
- **Colour rule from `globals.css`:** ink on paper. Green / amber / red belong to the meters. Nothing in this modal is saturated.
- **UI copy is in English**, matching the rest of the interface.
- **Storage key, verbatim:** `campaignforge:welcome-seen`.

---

### Task 1: Add the Dialog primitive

**Files:**
- Create: `src/components/ui/dialog.tsx` (generated, not written by hand)

**Interfaces:**
- Consumes: nothing.
- Produces: the exports Task 2 imports — `Dialog`, `DialogTrigger`, `DialogContent`, `DialogHeader`, `DialogFooter`, `DialogTitle`, `DialogDescription`, `DialogClose`.

- [ ] **Step 1: Generate the primitive**

```bash
npx shadcn@latest add dialog
```

It resolves `components.json` on its own: style `radix-nova`, `rsc: true`, ui alias `@/components/ui`, icon library `lucide`.

**If the command fails because the registry is unreachable, stop and report it.** Do not write `dialog.tsx` by hand — the CLAUDE.md rule is that `components/ui/` is generated. `radix-ui` 1.6.7 is installed locally and exposes `radix-ui/dialog`, so a hand-written fallback is technically possible, but it is a decision for the user, not for the implementer.

- [ ] **Step 2: Read the generated file**

Read `src/components/ui/dialog.tsx` in full and note three things Task 2 depends on:

1. Whether `DialogContent` already renders its own close `X` button (recent shadcn versions do, with an `sr-only` "Close" label). If it does, Task 2 must **not** add a second one.
2. The exact `data-slot` attribute values (`dialog-overlay`, `dialog-content`, …) — Task 2 Step 4 targets them from `globals.css`.
3. The default classes on `DialogHeader` (recent versions apply `text-center sm:text-left`), so Task 2's markup can override rather than fight them.

- [ ] **Step 3: Confirm nothing else changed**

Run: `git status --short`
Expected: `src/components/ui/dialog.tsx` as the only new file. If the CLI also touched `package.json`, `globals.css` or `components.json`, read each diff and keep only what the primitive genuinely needs.

- [ ] **Step 4: Typecheck**

Run: `npm run typecheck`
Expected: clean. The generated file must compile against React 19 and `radix-ui` 1.6.7 before anything is built on top of it.

**Deliverable:** the primitive exists and compiles. Nothing is rendered yet.

---

### Task 2: Build the AboutDialog and mount it in the header

**Files:**
- Create: `src/components/shared/about-dialog.tsx`
- Modify: `src/components/shared/site-header.tsx` (the `<ul>` inside `<nav aria-label="Main">`, lines 27-51)
- Modify: `src/app/globals.css` (unlayered block at the end, after the `[data-slot="label"]` rule)

**Interfaces:**
- Consumes: the `Dialog*` exports from Task 1; `Button` from `@/components/ui/button`; `cn` from `@/lib/utils`.
- Produces: `export function AboutDialog(): React.JSX.Element` — takes no props, owns all its state.

- [ ] **Step 1: Write the component**

Create `src/components/shared/about-dialog.tsx`:

```tsx
'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

/** Written once the intro has been dismissed, so it never auto-opens twice. */
const SEEN_KEY = 'campaignforge:welcome-seen';

const STEPS = [
  {
    number: '01',
    label: 'Analyse',
    body: 'Paste the page you want to promote. It is read and turned into an SEO title and a meta description, measured against the length search engines actually show.',
  },
  {
    number: '02',
    label: 'Track',
    body: 'Build UTM links on top of that campaign, and copy any of them in one click.',
  },
  {
    number: '03',
    label: 'Advertise',
    body: 'Generate ad variants per platform, each written inside that platform’s character limit.',
  },
] as const;

/**
 * Storage throws in Safari private browsing and under blocked-cookie settings.
 * Treating a failed read as "already seen" is the conservative branch: the
 * worst case is that someone misses the intro, not that it reappears forever.
 */
function hasSeenWelcome(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) !== null;
  } catch {
    return true;
  }
}

function markWelcomeSeen(): void {
  try {
    window.localStorage.setItem(SEEN_KEY, '1');
  } catch {
    // Nothing to do. It will simply auto-open again on the next visit.
  }
}

/**
 * The intro to the product. Opens itself once, on the first visit to the
 * landing page, and stays reachable from the header afterwards.
 */
export function AboutDialog() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  /*
    `localStorage` does not exist on the server, so the first visit can only be
    detected after mount. Starting closed and opening from an effect is also
    what keeps the server and client markup identical - seeding useState from
    storage would be a hydration mismatch.
  */
  useEffect(() => {
    if (pathname !== '/' || hasSeenWelcome()) return;
    setOpen(true);
  }, [pathname]);

  /*
    The flag is written here rather than on the buttons, because closing by Esc
    or by clicking the overlay means the same thing as clicking Start: it was
    seen. Handling it at the single source of close events is what makes that
    true for every path.
  */
  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) markWelcomeSeen();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="eyebrow hover:text-foreground flex min-h-[52px] items-center px-2.5 transition-colors">
        About
      </DialogTrigger>

      <DialogContent className="sm:max-w-[34rem]">
        <DialogHeader className="gap-3 text-left">
          <p className="eyebrow">About</p>
          <DialogTitle className="text-2xl uppercase sm:text-[2rem]">
            Campaign copy, measured to fit
          </DialogTitle>
          <DialogDescription className="text-foreground text-base">
            One page URL in. Search-ready copy, tracked links and ad variants out.
          </DialogDescription>
        </DialogHeader>

        <div className="tick-rule border-border h-2 w-full border-b" aria-hidden="true" />

        <ol className="grid gap-5">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="grid gap-1.5 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-0"
            >
              <p className="eyebrow sm:pt-1 sm:pr-4">
                {step.number} · {step.label}
              </p>
              <p className="text-muted-foreground text-sm leading-relaxed sm:tick-rule-vertical sm:pl-4">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        <DialogFooter>
          <DialogClose asChild>
            <Button size="lg">Start</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

Two adjustments to make against the file read in Task 1 Step 2:

- If `DialogContent` does **not** ship its own close button, add one before `DialogFooter`:
  `<DialogClose className="absolute top-4 right-4 ..."><X className="size-4" /><span className="sr-only">Close</span></DialogClose>`, importing `X` from `lucide-react`. If it does ship one, add nothing.
- `DialogTitle` renders an `<h2>`, so the global `h1, h2` rule in `globals.css` already gives it Archivo at `wdth 86`. Do not add `display-narrow` — it would be redundant. Only the size is overridden above, because the heading default (`sm:text-[1.75rem]`) is tuned for a full page, not a modal.

- [ ] **Step 2: Mount it in the header**

In `src/components/shared/site-header.tsx`, import the component:

```tsx
import { AboutDialog } from '@/components/shared/about-dialog';
```

and add one `<li>` after the `NAV_ITEMS.map(...)` block, still inside the `<ul>`:

```tsx
            <li>
              <AboutDialog />
            </li>
```

It carries no `aria-current` and no active underline: it opens a dialog, it is not a route, so it can never be the current page.

- [ ] **Step 3: Check it in the browser**

Run: `npm run dev`

On a fresh profile (or after `localStorage.removeItem('campaignforge:welcome-seen')` in the console), load `http://localhost:3000/` and confirm:

- the modal opens by itself, shortly after the page paints
- `Esc` closes it; reload — it does not come back
- the `About` item in the header reopens it
- focus lands inside the dialog on open and returns to `About` on close
- `Tab` cycles inside the dialog and never reaches the page behind it
- the page behind does not scroll while it is open
- loading `/campaigns` on a fresh profile does **not** auto-open it

- [ ] **Step 4: Adjust the material in `globals.css`**

Judge this from the browser, not from the code. The shadcn overlay defaults to a neutral black wash, which sits badly on the putty bench. If it needs correcting, add to the unlayered block at the end of `src/app/globals.css`, after the `[data-slot="label"]` rule:

```css
/* The wash is ink, like everything else on the bench - not neutral black. */
[data-slot="dialog-overlay"] {
  background-color: --alpha(var(--color-foreground) / 45%);
}

[data-slot="dialog-content"] {
  background-color: var(--color-card);
  border-color: var(--color-border);
  box-shadow: 0 24px 48px -24px --alpha(var(--color-foreground) / 55%);
}
```

Keep it material-only. Layout stays at the call site, per the comment already heading that block.

- [ ] **Step 5: Check the narrow layout**

At 375px wide: the three steps stack to one column (the `sm:` grid does not apply), the title does not overflow, the `Start` button is reachable, and the dialog does not exceed the viewport height. If the content is taller than the viewport, add `max-h-[85vh] overflow-y-auto` to the `DialogContent` className.

- [ ] **Step 6: Verify**

Run all three and show the output:

```bash
npm run lint
npm run typecheck
npm run build
```

Expected: all three clean. `npm run build` runs `prisma generate` first, so it needs `DATABASE_URL` in the environment.

- [ ] **Step 7: Hand back**

Do **not** commit. Report to the user: the files touched, the verification output, and anything adjusted in Step 4 or Step 5 that departs from this plan. The branch is `feature/welcome-dialog`; the user commits.

**Deliverable:** the modal auto-opens once on `/`, is dismissible for good, and is reopenable from the header on every page.

---

## Self-review against the spec

| Spec requirement | Task |
|---|---|
| Once per browser, `localStorage` | 2 · Step 1 (`hasSeenWelcome` / `markWelcomeSeen`) |
| Auto-open on `/` only | 2 · Step 1 (`pathname !== '/'` guard), verified 2 · Step 3 |
| Reopen from an `About` header item | 2 · Steps 1-2, verified 2 · Step 3 |
| shadcn `Dialog`, no new dependency | 1 |
| Lives in `src/components/shared/` | 2 · Step 1 |
| Self-contained state, no provider | 2 · Step 1 (no props, state internal) |
| No domain module | Absent by design — no task creates one |
| No tests | Global constraints; verification is Step 6 |
| Content: eyebrow, title, pitch, three steps, `Start` | 2 · Step 1 (`STEPS`, markup) |
| `try/catch` around storage | 2 · Step 1 |
| No hydration mismatch | 2 · Step 1 (`useState(false)` + effect, with the reason in a comment) |
| Flag written on all four close paths | 2 · Step 1 (`handleOpenChange`) |
| Radix a11y, `DialogTitle` required | 2 · Step 1, verified 2 · Step 3 |
| `prefers-reduced-motion` already global | No task needed — the rule at the end of `globals.css` covers it |
| Restyle via unlayered CSS, never editing `ui/` | 2 · Step 4 |
| Mobile-first | 2 · Step 5 |
| Registry-unreachable risk | 1 · Step 1 (stop and report) |
