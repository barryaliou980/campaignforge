'use client';

import { useState, useSyncExternalStore } from 'react';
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
 * Treating a failed read as "already seen" is the conservative branch: the worst
 * case is that someone misses the intro, not that it reappears on every load.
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

/** Fires only for other tabs, which is the one case this component cannot see. */
function subscribeToSeen(onStoreChange: () => void): () => void {
  window.addEventListener('storage', onStoreChange);
  return () => window.removeEventListener('storage', onStoreChange);
}

/**
 * The server has no storage to read, so it renders as though the intro had
 * already been seen: closed. React re-reads the real value straight after
 * hydration, which is what keeps the two markups identical.
 */
function seenOnServer(): boolean {
  return true;
}

/**
 * The introduction to the product. Opens itself once, on a first visit to the
 * landing page, and stays reachable from the header for every visit after.
 */
export function AboutDialog() {
  const pathname = usePathname();
  const hasSeen = useSyncExternalStore(subscribeToSeen, hasSeenWelcome, seenOnServer);

  /*
    `null` means nobody has touched it yet, so the automatic rule below decides.
    Once the visitor opens or closes it themselves, their choice takes over for
    the rest of the page's life.
  */
  const [choice, setChoice] = useState<boolean | null>(null);

  /* Only the landing page introduces itself. Reaching /campaigns from a shared
     link usually means a task is already underway, and interrupting that is
     worse than staying quiet. */
  const open = choice ?? (pathname === '/' && !hasSeen);

  /*
    The flag is written here rather than on the buttons, because closing with
    Esc or by clicking the overlay means the same thing as pressing Start: it
    was seen. Handling it at the single source of close events is what makes
    that true for every path out of the dialog.
  */
  function handleOpenChange(next: boolean) {
    setChoice(next);
    if (!next) markWelcomeSeen();
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {/*
        Styled like the two nav links beside it, minus the active underline - it
        opens a dialog rather than going somewhere, so it is never the current
        page.
      */}
      <DialogTrigger className="eyebrow hover:text-foreground flex min-h-[52px] items-center px-2.5 transition-colors">
        About
      </DialogTrigger>

      {/*
        Wide enough to read as the sheet the whole product is introduced on, but
        held under the 54rem page measure so it still sits *on* the page rather
        than replacing it. The padding tracks the card spacing scale (20px, 28px
        from `sm`), because a large surface with the primitive's default 16px
        would read as a small dialog that was simply stretched.
      */}
      <DialogContent className="max-h-[85dvh] gap-5 overflow-y-auto p-5 sm:max-w-[44rem] sm:gap-6 sm:p-7">
        <DialogHeader className="gap-3">
          <p className="eyebrow">About</p>

          {/*
            The primitive sets `font-heading`, which outranks the base `h1, h2`
            rule and would drop the title back into the body face. `font-display`
            wins Archivo back; the narrow width axis still comes from the base
            rule.
          */}
          <DialogTitle className="font-display text-[1.75rem] leading-[0.98] font-extrabold uppercase sm:text-[2.5rem]">
            Campaign copy, measured to fit
          </DialogTitle>

          <DialogDescription className="text-foreground text-base">
            One page URL in. Search-ready copy, tracked links and ad variants out.
          </DialogDescription>
        </DialogHeader>

        <div className="tick-rule border-border h-2 w-full border-b" aria-hidden="true" />

        {/* 7.5rem is the label column every PageHeader and Section already hangs
            off, so the modal reads on the same spine as the pages behind it. */}
        <ol className="grid gap-6">
          {STEPS.map((step) => (
            <li
              key={step.number}
              className="grid gap-1.5 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-0"
            >
              <p className="eyebrow sm:pt-1 sm:pr-6">
                {step.number} · {step.label}
              </p>
              <p className="text-muted-foreground text-[0.9375rem] leading-relaxed sm:tick-rule-vertical sm:pl-6">
                {step.body}
              </p>
            </li>
          ))}
        </ol>

        {/* The primitive's negative margins are hard-coded to a 16px padding.
            They have to be restated to match the padding set above, or the
            footer bar stops reaching the edges of the sheet. */}
        <DialogFooter className="-mx-5 -mb-5 p-5 sm:-mx-7 sm:-mb-7 sm:p-7">
          <DialogClose asChild>
            <Button size="lg">Start</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
