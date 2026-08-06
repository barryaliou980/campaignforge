import { AD_PLATFORMS, type AdPlatform } from '@/domain/ad-copy';

import { PreviewFrame, Truncated } from './preview-frame';

function toHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

interface AdPreviewProps {
  platform: AdPlatform;
  url: string;
  headline: string;
  description: string;
  cta: string;
}

/**
 * A variant in the shape it will actually run in. Google puts the headline in
 * the result list; Meta puts it in the link card under the post copy - which is
 * why the same three fields carry different weight on each platform.
 */
export function AdPreview({ platform, url, headline, description, cta }: AdPreviewProps) {
  const spec = AD_PLATFORMS[platform];
  const host = toHost(url);

  if (platform === 'google') {
    return (
      <PreviewFrame label="Google search ad">
        <div className="max-w-[37rem] font-sans">
          <p className="text-serp-text text-xs font-bold">Sponsored</p>

          <div className="mt-1.5 flex items-center gap-2">
            <span
              className="border-border text-serp-text flex size-6 items-center justify-center rounded-full border text-[0.625rem] font-semibold uppercase"
              aria-hidden="true"
            >
              {host.charAt(0)}
            </span>
            <span className="text-serp-text truncate text-xs leading-tight">{host}</span>
          </div>

          <p className="text-serp-link mt-2 text-lg leading-snug">
            <Truncated value={headline} max={spec.headline.max} placeholder="Your headline" />
          </p>

          <p className="text-serp-text mt-1 text-sm leading-relaxed">
            <Truncated
              value={description}
              max={spec.description.max}
              placeholder="Your description"
            />
          </p>

          <p className="text-serp-link mt-1.5 text-sm font-medium">
            <Truncated value={cta} max={spec.cta.max} placeholder="Your call to action" /> ›
          </p>
        </div>
      </PreviewFrame>
    );
  }

  return (
    <PreviewFrame label="Meta feed ad">
      <div className="max-w-[26rem] font-sans">
        <div className="flex items-center gap-2.5">
          <span
            className="border-border bg-secondary text-serp-text flex size-8 items-center justify-center rounded-full border text-xs font-semibold uppercase"
            aria-hidden="true"
          >
            {host.charAt(0)}
          </span>
          <span className="grid gap-0.5">
            <span className="text-serp-text text-sm leading-none font-semibold">{host}</span>
            <span className="text-serp-text/70 text-xs leading-none">Sponsored</span>
          </span>
        </div>

        <p className="text-serp-text mt-3 text-sm leading-relaxed">
          <Truncated
            value={description}
            max={spec.description.max}
            placeholder="Your description"
          />
        </p>

        {/* The link card: on Meta this is where the headline and the button live. */}
        <div className="border-border bg-secondary/60 mt-3 flex items-center gap-3 border p-3">
          <span className="min-w-0 flex-1">
            <span className="text-serp-text/70 block text-[0.625rem] tracking-wider uppercase">
              {host}
            </span>
            <span className="text-serp-text mt-0.5 block text-sm leading-snug font-semibold">
              <Truncated value={headline} max={spec.headline.max} placeholder="Your headline" />
            </span>
          </span>

          <span className="border-border bg-serp-surface text-serp-text shrink-0 border px-3 py-1.5 text-xs font-medium">
            <Truncated value={cta} max={spec.cta.max} placeholder="Learn more" />
          </span>
        </div>
      </div>
    </PreviewFrame>
  );
}
