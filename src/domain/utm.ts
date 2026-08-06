/**
 * UTM business rules: value slugification, base-URL normalisation and final-URL
 * construction.
 *
 * Pure by contract — no framework imports, no I/O — which is what lets the client
 * form compute its live preview with the exact functions the Server Action uses to
 * validate and store. One implementation, so the preview cannot lie.
 */

/** Analytics tools truncate long values; 100 is well past any sane campaign name. */
export const UTM_VALUE_MAX = 100;

/** Practical ceiling for a URL that still works everywhere. */
export const BASE_URL_MAX = 2000;

export interface UtmParams {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

export type BaseUrlError = 'empty' | 'invalid' | 'unsupported-scheme';

export type BaseUrlResult = { ok: true; url: string } | { ok: false; reason: BaseUrlError };

const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

/** A stored tracking link is clickable and copyable, so nothing but the web schemes. */
const ALLOWED_PROTOCOLS = new Set(['http:', 'https:']);

/**
 * Turns free text into a stable UTM value: lowercase, hyphen-separated, punctuation
 * removed. Prevents "Email" and "email" reporting as two distinct mediums.
 *
 * Unicode letters survive — an accented campaign name is percent-encoded at build
 * time rather than mangled here.
 */
export function slugifyUtmValue(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/gu, '-')
    .replace(/[^\p{L}\p{N}\-_.]/gu, '')
    .replace(/-{2,}/gu, '-')
    .replace(/^-+|-+$/gu, '');
}

/**
 * Accepts what a marketer actually pastes. A missing scheme is assumed to be https
 * rather than rejected; everything else must genuinely parse.
 */
export function normalizeBaseUrl(raw: string): BaseUrlResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return { ok: false, reason: 'empty' };
  }

  const candidate = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;

  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, reason: 'invalid' };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, reason: 'unsupported-scheme' };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Assembles the final tracking URL. Expects a base URL that already passed
 * `normalizeBaseUrl`.
 *
 * `url.searchParams` is a `URLSearchParams`, so encoding is handled for us, `set`
 * overwrites a same-named parameter in place while leaving the others alone, and
 * `toString()` re-emits any fragment last.
 */
export function buildUtmUrl(baseUrl: string, params: UtmParams): string {
  const url = new URL(baseUrl);

  url.searchParams.set('utm_source', params.utmSource);
  url.searchParams.set('utm_medium', params.utmMedium);
  url.searchParams.set('utm_campaign', params.utmCampaign);

  return url.toString();
}
