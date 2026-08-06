import { describe, expect, it } from 'vitest';

import { normalizeUrl } from './page-analysis';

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
