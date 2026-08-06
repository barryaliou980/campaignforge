import { SEO_DESCRIPTION_RANGE, SEO_TITLE_RANGE } from '@/domain/seo';

import { PreviewFrame, Truncated } from './preview-frame';

/** Google shows the host and the path as breadcrumbs, not the raw URL. */
function toBreadcrumb(url: string): { host: string; trail: string } {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname.split('/').filter(Boolean);

    return {
      host: parsed.hostname.replace(/^www\./i, ''),
      trail: segments.length === 0 ? '' : ` › ${segments.join(' › ')}`,
    };
  } catch {
    return { host: url, trail: '' };
  }
}

interface SerpPreviewProps {
  url: string;
  title: string;
  description: string;
}

/**
 * The title and meta description as a search result, cut at the budgets the
 * meters enforce. It is the reason the limits matter, so it sits above the
 * fields rather than below them.
 */
export function SerpPreview({ url, title, description }: SerpPreviewProps) {
  const { host, trail } = toBreadcrumb(url);

  return (
    <PreviewFrame label="Google results">
      <div className="max-w-[37rem] font-sans">
        <div className="flex items-center gap-2">
          <span
            className="border-border text-serp-text flex size-6 items-center justify-center rounded-full border text-[0.625rem] font-semibold uppercase"
            aria-hidden="true"
          >
            {host.charAt(0)}
          </span>
          <span className="text-serp-text min-w-0 truncate text-xs leading-tight">
            {host}
            <span className="text-serp-url block">
              {host}
              {trail}
            </span>
          </span>
        </div>

        <p className="text-serp-link mt-2 text-lg leading-snug">
          <Truncated
            value={title}
            max={SEO_TITLE_RANGE.max}
            placeholder="Your SEO title appears here"
          />
        </p>

        <p className="text-serp-text mt-1 text-sm leading-relaxed">
          <Truncated
            value={description}
            max={SEO_DESCRIPTION_RANGE.max}
            placeholder="Your meta description appears here"
          />
        </p>
      </div>
    </PreviewFrame>
  );
}
