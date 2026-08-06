/**
 * Page-analysis business rules: what counts as a fetchable address, what is worth
 * extracting from a page, and the prompt built from it.
 *
 * Pure by contract — no framework imports, no I/O — so it stays testable in a
 * plain Node process.
 */

/** A scheme is only honoured when it is followed by `//`; `example.com:8080` is a host, not a scheme. */
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * Matches input that starts with an opaque scheme (e.g., `mailto:`, `tel:`) but NOT a host:port.
 * Opaque schemes have content after the colon that's not a valid port number (1-5 digits).
 * Port terminators include `/`, `?`, `#`, and end-of-string.
 */
const OPAQUE_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:(?!\d{1,5}(?:[/?#]|$))/i;

/**
 * Hosts the server must never be talked into fetching. This is the SSRF guard:
 * the address comes from the user, and the server sits inside a private network
 * with a cloud metadata endpoint one request away.
 */
const BLOCKED_HOST_PATTERNS: readonly RegExp[] = [
  /^localhost$/i,
  /\.localhost$/i,
  /^127\./,
  /^0\.0\.0\.0$/,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
];

/**
 * Canonicalises a user-supplied address, or returns `null` when it is not a
 * public http(s) URL. Null rather than a throw: callers surface this as an
 * ordinary field error, not an exception.
 */
export function normalizeUrl(raw: string): string | null {
  const trimmed = raw.trim();

  if (trimmed === '') {
    return null;
  }

  // Reject opaque schemes (mailto:, tel:, etc.) that don't have // — they'd be
  // reinterpreted as userinfo if we prepend https://, bypassing the hostname checks.
  if (OPAQUE_SCHEME_PATTERN.test(trimmed) && !SCHEME_PATTERN.test(trimmed)) {
    return null;
  }

  const candidate = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;

  let url: URL;

  try {
    url = new URL(candidate);
  } catch {
    return null;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return null;
  }

  // Strip trailing dot before checks; DNS treats `example.com.` (FQDN) as `example.com`,
  // but URL.hostname keeps the dot, allowing `localhost.` to bypass pattern matching.
  const host = url.hostname.replace(/\.$/, '');

  // Bracketed IPv6 and single-label hosts are intranet-shaped, never a public page.
  if (!host.includes('.')) {
    return null;
  }

  if (BLOCKED_HOST_PATTERNS.some((pattern) => pattern.test(host))) {
    return null;
  }

  // Normalize the URL by removing the trailing dot from hostname if present.
  url.hostname = host;
  url.hash = '';

  return url.toString();
}

export interface PageExtract {
  readonly title: string;
  readonly metaDescription: string;
  readonly headings: readonly string[];
  readonly text: string;
}

/** Enough context for the model without paying for a whole sitemap of tokens. */
export const EXTRACT_TEXT_MAX = 6000;

/** Below this, a page is chrome and no copy — analysing it would be inventing. */
export const MIN_TEXT_LENGTH = 200;

/** Elements whose text is navigation or code, never the page's message. */
const STRIPPED_ELEMENTS = ['script', 'style', 'noscript', 'nav', 'footer', 'svg', 'template'];

function decodeEntities(value: string): string {
  return value
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function collapse(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function toPlainText(html: string): string {
  return collapse(decodeEntities(html.replace(/<[^>]+>/g, ' ')));
}

function stripElements(html: string): string {
  // First pass: remove paired tags (well-formed documents)
  let result = STRIPPED_ELEMENTS.reduce(
    (acc, tag) => acc.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`, 'gi'), ' '),
    html,
  );

  // Second pass: remove unclosed tags and everything after them to end of document
  // (handles malformed pages or truncated responses)
  result = STRIPPED_ELEMENTS.reduce(
    (acc, tag) => acc.replace(new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*$`, 'gi'), ' '),
    result,
  );

  return result;
}

/**
 * Pulls the readable parts out of raw HTML with regular expressions rather than a
 * DOM parser: at this scope it is accurate enough, it keeps the function pure,
 * and it adds no dependency.
 */
export function extractPageContent(html: string): PageExtract {
  const cleaned = stripElements(html);

  const titleMatch = cleaned.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

  // `name` and `content` appear in either order in the wild.
  const metaMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i);

  const headings = [...cleaned.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)]
    .map((match) => toPlainText(match[1]))
    .filter((heading) => heading !== '');

  return {
    title: toPlainText(titleMatch?.[1] ?? ''),
    metaDescription: collapse(decodeEntities(metaMatch?.[1] ?? '')),
    headings,
    text: toPlainText(cleaned).slice(0, EXTRACT_TEXT_MAX),
  };
}

/** Guards the analysis against pages that carry no message to analyse. */
export function hasEnoughContent(extract: PageExtract): boolean {
  return extract.title !== '' && extract.text.length >= MIN_TEXT_LENGTH;
}
