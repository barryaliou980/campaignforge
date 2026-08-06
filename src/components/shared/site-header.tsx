'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { AboutDialog } from '@/components/shared/about-dialog';
import { cn } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/', label: 'Generate' },
  { href: '/campaigns', label: 'Campaigns' },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="bg-background/85 sticky top-0 z-20 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[54rem] items-center justify-between gap-6 px-5 sm:px-8">
        <Link
          href="/"
          className="display-narrow flex min-h-[52px] items-center text-base leading-none font-extrabold uppercase focus-visible:outline-none"
        >
          CampaignForge
        </Link>

        <nav aria-label="Main">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'eyebrow relative flex min-h-[52px] items-center px-2.5 transition-colors',
                      'after:absolute after:inset-x-2.5 after:bottom-3 after:h-0.5 after:transition-colors',
                      isActive
                        ? 'text-foreground after:bg-foreground'
                        : 'hover:text-foreground after:bg-transparent',
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}

            <li>
              <AboutDialog />
            </li>
          </ul>
        </nav>
      </div>

      {/* The scale the whole product is built on, drawn along its own edge. */}
      <div className="tick-rule border-border h-2 w-full border-b" aria-hidden="true" />
    </header>
  );
}
