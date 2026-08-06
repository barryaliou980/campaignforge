import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface RouteMessageProps {
  /** `error` tints the panel; `neutral` is for a page that simply is not there. */
  tone?: 'error' | 'neutral';
  label: string;
  title: string;
  /** What happened and what it means for the reader's data. */
  children: ReactNode;
  actions?: ReactNode;
}

/**
 * A whole route that could not render. Left-aligned and stated plainly: a
 * centred panel with an icon reads as an apology, and the reader needs a fact
 * and a way forward.
 */
export function RouteMessage({
  tone = 'error',
  label,
  title,
  children,
  actions,
}: RouteMessageProps) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'grid justify-items-start gap-3 border p-6 sm:p-10',
        tone === 'error'
          ? 'border-destructive/40 bg-destructive/5'
          : 'border-border bg-secondary/70',
      )}
    >
      <p className={cn('eyebrow', tone === 'error' && 'text-destructive')}>{label}</p>
      <h1 className="text-2xl sm:text-3xl">{title}</h1>
      <p className="text-muted-foreground max-w-prose text-sm">{children}</p>
      {actions ? <div className="mt-3 flex flex-wrap items-center gap-4">{actions}</div> : null}
    </div>
  );
}
