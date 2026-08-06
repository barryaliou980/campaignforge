import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface EmptyStateProps {
  /** Engraved name for the slot that is empty. */
  label: string;
  /** What is missing, stated plainly. */
  title: string;
  /** One sentence telling the reader what to do about it. */
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

/**
 * An empty slot in the instrument, not a placeholder illustration: a scale with
 * nothing on it yet, an engraved label, and a single instruction.
 */
export function EmptyState({ label, title, children, action, className }: EmptyStateProps) {
  return (
    <div className={cn('border-border bg-secondary/70 border', className)}>
      <div className="tick-rule border-border h-2 w-full border-b" aria-hidden="true" />

      <div className="grid justify-items-start gap-2 px-5 py-8 sm:px-7 sm:py-10">
        <p className="eyebrow">{label}</p>
        <p className="text-base font-semibold">{title}</p>
        <p className="text-muted-foreground max-w-prose text-sm">{children}</p>
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}
