import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface PreviewFrameProps {
  /** Names the surface being simulated, e.g. "Google results". */
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * The quarantine for borrowed styling. Everything inside a frame is drawn in
 * another platform's colours and type, because a preview is only worth showing
 * if it looks like the thing it predicts. Nothing outside a frame may.
 */
export function PreviewFrame({ label, children, className }: PreviewFrameProps) {
  return (
    <figure className={cn('grid gap-0', className)}>
      <figcaption className="eyebrow border-border bg-secondary border-x border-t px-3 py-2">
        {label}
      </figcaption>
      <div className="border-border bg-serp-surface border p-4 sm:p-5">{children}</div>
    </figure>
  );
}

/**
 * Splits copy at the budget so a preview can show what survives and what the
 * platform drops, instead of silently cutting.
 */
export function splitAtBudget(value: string, max: number): { kept: string; dropped: string } {
  const characters = [...value];

  return {
    kept: characters.slice(0, max).join(''),
    dropped: characters.slice(max).join(''),
  };
}

interface TruncatedProps {
  value: string;
  max: number;
  /** Rendered when the field is still empty, so the frame never collapses. */
  placeholder: string;
}

/** Copy past the budget stays visible but greyed and struck: this is what you lose. */
export function Truncated({ value, max, placeholder }: TruncatedProps) {
  const trimmed = value.trim();

  if (trimmed === '') {
    return <span className="text-muted-foreground italic">{placeholder}</span>;
  }

  const { kept, dropped } = splitAtBudget(trimmed, max);

  return (
    <>
      {kept}
      {dropped === '' ? null : (
        <span className="text-muted-foreground line-through decoration-1 opacity-70">
          {dropped}
        </span>
      )}
    </>
  );
}
