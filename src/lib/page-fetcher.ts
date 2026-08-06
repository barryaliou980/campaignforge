import { normalizeUrl } from '@/domain/page-analysis';

const REQUEST_TIMEOUT_MS = 8_000;

/** A page bigger than this is a download, not copy worth analysing. */
const MAX_BYTES = 1_000_000;

const USER_AGENT =
  'Mozilla/5.0 (compatible; CampaignForge/1.0; +https://campaignforge.local/bot)';

/** Why a fetch failed, so callers can map it to a user-facing message. */
export type PageFetchReason =
  | 'invalid-url'
  | 'not-found'
  | 'unreachable'
  | 'timeout'
  | 'not-html';

export class PageFetchError extends Error {
  readonly reason: PageFetchReason;

  constructor(reason: PageFetchReason, message: string) {
    super(message);
    this.name = 'PageFetchError';
    this.reason = reason;
  }
}

/**
 * Downloads a public page as HTML text.
 *
 * The address is re-validated here even though the schema already did it: this is
 * the function that actually opens a socket, so it owns the SSRF guarantee rather
 * than inheriting it from whoever called it.
 */
export async function fetchPageHtml(url: string): Promise<string> {
  const safeUrl = normalizeUrl(url);

  if (safeUrl === null) {
    throw new PageFetchError('invalid-url', 'Refused to fetch a non-public address');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(safeUrl, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
    });

    if (response.status === 404 || response.status === 410) {
      throw new PageFetchError('not-found', `Page returned ${response.status}`);
    }

    if (!response.ok) {
      throw new PageFetchError('unreachable', `Page returned ${response.status}`);
    }

    if (!(response.headers.get('content-type') ?? '').includes('text/html')) {
      throw new PageFetchError('not-html', 'Response is not an HTML document');
    }

    const html = await response.text();

    return html.slice(0, MAX_BYTES);
  } catch (error) {
    if (error instanceof PageFetchError) {
      throw error;
    }

    if (error instanceof Error && error.name === 'AbortError') {
      throw new PageFetchError('timeout', 'Page did not respond in time');
    }

    // DNS failure, refused connection, TLS error: all "we could not reach it".
    throw new PageFetchError(
      'unreachable',
      error instanceof Error ? error.message : String(error),
    );
  } finally {
    clearTimeout(timeout);
  }
}
