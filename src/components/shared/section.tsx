import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SectionProps {
  /** Engraved name of the section. Doubles as the accessible label. */
  label: string;
  /** Unique id, so the region is announced by its label. */
  id: string;
  /** Right-hand reading, e.g. a count. Kept short - it sits on one line. */
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Hangs a block of content off a labelled spine. On wide screens the label sits
 * in its own column and the content hangs from a dashed scale; below that it
 * folds to a plain eyebrow above the content, which is all a narrow screen has
 * room for.
 */
export function Section({ label, id, meta, children, className }: SectionProps) {
  return (
    <section
      aria-labelledby={id}
      className={cn('grid gap-4 lg:grid-cols-[7.5rem_minmax(0,1fr)] lg:gap-0', className)}
    >
      <div className="flex items-baseline justify-between gap-4 lg:block lg:pr-6">
        <h2 id={id} className="eyebrow">
          {label}
        </h2>
        {meta ? (
          <p className="text-muted-foreground mt-0 font-mono text-xs tabular-nums lg:mt-2">
            {meta}
          </p>
        ) : null}
      </div>

      <div className="grid gap-5 lg:tick-rule-vertical lg:pl-6">{children}</div>
    </section>
  );
}
