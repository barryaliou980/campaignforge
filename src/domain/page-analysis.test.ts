import { describe, expect, it } from 'vitest';

import {
  EXTRACT_TEXT_MAX,
  MIN_TEXT_LENGTH,
  extractPageContent,
  hasEnoughContent,
  normalizeUrl,
} from './page-analysis';

describe('normalizeUrl', () => {
  it('assumes https when the scheme is missing', () => {
    expect(normalizeUrl('example.com/shoes')).toBe('https://example.com/shoes');
  });

  it('keeps an explicit http scheme', () => {
    expect(normalizeUrl('http://example.com/shoes')).toBe('http://example.com/shoes');
  });

  it('preserves the path and the query string', () => {
    expect(normalizeUrl('https://example.com/a/b?c=1&d=2')).toBe(
      'https://example.com/a/b?c=1&d=2',
    );
  });

  it('keeps an explicit port', () => {
    expect(normalizeUrl('example.com:8080/shoes')).toBe('https://example.com:8080/shoes');
  });

  it('drops the fragment, which the server never sees anyway', () => {
    expect(normalizeUrl('https://example.com/a#section')).toBe('https://example.com/a');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeUrl('  https://example.com/  ')).toBe('https://example.com/');
  });

  it('rejects an empty or blank input', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('   ')).toBeNull();
  });

  it('rejects schemes other than http and https', () => {
    expect(normalizeUrl('ftp://example.com')).toBeNull();
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('data:text/html,<h1>hi</h1>')).toBeNull();
    expect(normalizeUrl('file:///etc/passwd')).toBeNull();
  });

  it('rejects loopback and link-local hosts', () => {
    expect(normalizeUrl('http://localhost:3000')).toBeNull();
    expect(normalizeUrl('http://app.localhost')).toBeNull();
    expect(normalizeUrl('http://127.0.0.1')).toBeNull();
    expect(normalizeUrl('http://0.0.0.0')).toBeNull();
    expect(normalizeUrl('http://[::1]')).toBeNull();
  });

  it('rejects private network ranges', () => {
    expect(normalizeUrl('http://10.0.0.5')).toBeNull();
    expect(normalizeUrl('http://192.168.1.1')).toBeNull();
    expect(normalizeUrl('http://172.16.0.1')).toBeNull();
    expect(normalizeUrl('http://172.31.255.254')).toBeNull();
  });

  it('rejects the cloud metadata endpoint', () => {
    expect(normalizeUrl('http://169.254.169.254/latest/meta-data/')).toBeNull();
  });

  it('accepts a public host that merely starts with a private-looking number', () => {
    expect(normalizeUrl('https://172.32.0.1/page')).toBe('https://172.32.0.1/page');
  });

  it('rejects a host with no dot in it', () => {
    expect(normalizeUrl('http://intranet/page')).toBeNull();
  });

  it('rejects garbage that cannot parse as a URL', () => {
    expect(normalizeUrl('http://')).toBeNull();
    expect(normalizeUrl('not a url at all')).toBeNull();
  });

  describe('SSRF adversarial cases', () => {
    it('rejects trailing-dot bypass of loopback hosts', () => {
      expect(normalizeUrl('http://localhost./page')).toBeNull();
      expect(normalizeUrl('http://app.localhost./page')).toBeNull();
      expect(normalizeUrl('http://intranet./page')).toBeNull();
      expect(normalizeUrl('http://127.0.0.1./page')).toBeNull();
    });

    it('rejects alternate IPv4 encodings of loopback', () => {
      expect(normalizeUrl('http://2130706433')).toBeNull();
      expect(normalizeUrl('http://0177.0.0.1')).toBeNull();
      expect(normalizeUrl('http://0x7f000001')).toBeNull();
      expect(normalizeUrl('http://127.1')).toBeNull();
    });

    it('rejects IPv6 loopback forms', () => {
      expect(normalizeUrl('http://[::1]')).toBeNull();
      expect(normalizeUrl('http://[::ffff:127.0.0.1]')).toBeNull();
    });

    it('rejects userinfo trick to hide private IP', () => {
      expect(normalizeUrl('http://public.com@127.0.0.1/')).toBeNull();
    });

    it('rejects opaque schemes that could bypass hostname checks', () => {
      expect(normalizeUrl('mailto:someone@example.com')).toBeNull();
    });

    it('accepts public host with trailing dot (fully-qualified domain name)', () => {
      // Trailing dots are stripped for checks but preserved as they are valid FQDNs,
      // though we normalize by removing the dot from the returned URL.
      expect(normalizeUrl('https://example.com./page')).toBe('https://example.com/page');
    });
  });

  describe('port parsing regressions', () => {
    it('preserves port with query string', () => {
      // URL normalization adds a slash between host:port and query, per URL standard.
      expect(normalizeUrl('example.com:8080?x=1')).toBe('https://example.com:8080/?x=1');
    });

    it('handles port with fragment by stripping the fragment', () => {
      // The function removes fragments before returning, and URL normalization adds a trailing slash.
      expect(normalizeUrl('example.com:8080#frag')).toBe('https://example.com:8080/');
    });

    it('continues to reject opaque schemes', () => {
      // Regression guard: opaque scheme rejection must not be loosened by port pattern changes.
      expect(normalizeUrl('mailto:someone@example.com')).toBeNull();
    });
  });
});

const PAGE = `
  <!doctype html>
  <html lang="en">
    <head>
      <title>  Running shoes for flat feet  </title>
      <meta name="description" content="Arch support that actually holds up." />
      <style>body { color: red; }</style>
    </head>
    <body>
      <nav>Home Shop Contact</nav>
      <h1>Shoes built for flat arches</h1>
      <p>We fit runners who overpronate.</p>
      <h2>How we measure</h2>
      <script>window.analytics = 1;</script>
      <footer>All rights reserved</footer>
    </body>
  </html>
`;

describe('extractPageContent', () => {
  it('reads and trims the title', () => {
    expect(extractPageContent(PAGE).title).toBe('Running shoes for flat feet');
  });

  it('reads the meta description', () => {
    expect(extractPageContent(PAGE).metaDescription).toBe(
      'Arch support that actually holds up.',
    );
  });

  it('collects h1 to h3 in document order', () => {
    expect(extractPageContent(PAGE).headings).toEqual([
      'Shoes built for flat arches',
      'How we measure',
    ]);
  });

  it('keeps the body copy', () => {
    expect(extractPageContent(PAGE).text).toContain('We fit runners who overpronate.');
  });

  it('drops script, style, nav and footer content', () => {
    const { text } = extractPageContent(PAGE);

    expect(text).not.toContain('window.analytics');
    expect(text).not.toContain('color: red');
    expect(text).not.toContain('All rights reserved');
    expect(text).not.toContain('Home Shop Contact');
  });

  it('strips tags from fixture content', () => {
    expect(extractPageContent(PAGE).text).not.toMatch(/[<>]/);
  });

  it('collapses whitespace', () => {
    expect(extractPageContent('<p>a\n\n   b</p>').text).toBe('a b');
  });

  it('decodes the common HTML entities', () => {
    expect(extractPageContent('<p>Tom &amp; Jerry&nbsp;run</p>').text).toBe('Tom & Jerry run');
  });

  it('truncates very long pages', () => {
    const long = `<p>${'a'.repeat(EXTRACT_TEXT_MAX + 500)}</p>`;

    expect(extractPageContent(long).text).toHaveLength(EXTRACT_TEXT_MAX);
  });

  it('returns empty fields rather than throwing on markup it cannot parse', () => {
    expect(extractPageContent('')).toEqual({
      title: '',
      metaDescription: '',
      headings: [],
      text: '',
    });
  });

  it('reads a meta description written with content before name', () => {
    const html = '<meta content="Reversed order." name="description">';

    expect(extractPageContent(html).metaDescription).toBe('Reversed order.');
  });

  it('removes unclosed script tags and their payload', () => {
    const html = '<p>Real content</p><script>alert("injected");';

    const { text } = extractPageContent(html);
    expect(text).toContain('Real content');
    expect(text).not.toContain('alert');
    expect(text).not.toContain('injected');
  });

  it('removes unclosed style tags and their payload', () => {
    const html = '<p>Real content</p><style>body { color: red }';

    const { text } = extractPageContent(html);
    expect(text).toContain('Real content');
    expect(text).not.toContain('color: red');
  });

  it('still extracts well-formed pages correctly after the unclosed-tag pass', () => {
    // Guard against the second pass over-matching on well-formed documents
    const wellFormed = `
      <title>Test</title>
      <p>Page body</p>
      <script>console.log('ok');</script>
      <footer>Footer text</footer>
    `;

    const extract = extractPageContent(wellFormed);
    expect(extract.title).toBe('Test');
    expect(extract.text).toContain('Page body');
    expect(extract.text).not.toContain('console.log');
    expect(extract.text).not.toContain('Footer');
  });

  it('returns false for hasEnoughContent when only bulk is unclosed script', () => {
    // Demonstrate the security fix: a page with only an unclosed script and minimal real text
    const html = `<p>Hi</p><script>const payload = '${'x'.repeat(EXTRACT_TEXT_MAX)}';`;

    const extract = extractPageContent(html);
    // The unclosed script and its huge payload should be stripped
    expect(extract.text).toContain('Hi');
    expect(extract.text.length).toBeLessThan(EXTRACT_TEXT_MAX);
    // With such little real content, hasEnoughContent should reject it
    expect(hasEnoughContent(extract)).toBe(false);
  });
});

describe('hasEnoughContent', () => {
  const enoughText = 'a'.repeat(MIN_TEXT_LENGTH);

  it('accepts a page with a title and enough text', () => {
    expect(
      hasEnoughContent({ title: 'A page', metaDescription: '', headings: [], text: enoughText }),
    ).toBe(true);
  });

  it('rejects a page with too little text', () => {
    expect(
      hasEnoughContent({
        title: 'A page',
        metaDescription: '',
        headings: [],
        text: 'a'.repeat(MIN_TEXT_LENGTH - 1),
      }),
    ).toBe(false);
  });

  it('rejects a page with no title', () => {
    expect(
      hasEnoughContent({ title: '', metaDescription: '', headings: [], text: enoughText }),
    ).toBe(false);
  });
});
