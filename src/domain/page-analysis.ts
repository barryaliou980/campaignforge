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
