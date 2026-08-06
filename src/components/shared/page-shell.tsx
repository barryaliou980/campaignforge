import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

/**
 * Every page is one column of content hanging off a labelled spine. The width is
 * set once here so the header rule, the page title and every section below stay
 * on the same measure.
 */
export function PageShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={cn(
        'mx-auto w-full max-w-[54rem] flex-1 px-5 pt-10 pb-24 sm:px-8 sm:pt-14',
        className,
      )}
    >
      {children}
    </main>
  );
}

interface PageHeaderProps {
  /** Where this page sits in the pipeline, e.g. "Step 01 · Analyse". */
  eyebrow: string;
  title: ReactNode;
  /** Subhead, meta line, or anything else that belongs under the title. */
  children?: ReactNode;
  /** Sits above the title, outside the spine - a way back, when there is one. */
  back?: ReactNode;
  className?: string;
}

export function PageHeader({ eyebrow, title, children, back, className }: PageHeaderProps) {
  return (
    <header className={cn('mb-10 sm:mb-14', className)}>
      {back ? <div className="mb-8">{back}</div> : null}

      <div className="grid gap-4 lg:grid-cols-[7.5rem_minmax(0,1fr)] lg:gap-0">
        <p className="eyebrow lg:pt-2 lg:pr-6">{eyebrow}</p>

        <div className="grid gap-5 lg:tick-rule-vertical lg:pl-6">
          {title}
          {children}
        </div>
      </div>
    </header>
  );
}
