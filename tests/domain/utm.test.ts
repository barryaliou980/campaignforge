import { describe, expect, it } from 'vitest';

import {
  BASE_URL_MAX,
  UTM_VALUE_MAX,
  buildUtmUrl,
  normalizeBaseUrl,
  slugifyUtmValue,
} from '@/domain/utm';

describe('slugifyUtmValue', () => {
  it('lowercases and hyphenates a multi-word value', () => {
    expect(slugifyUtmValue('  Newsletter  Interne ')).toBe('newsletter-interne');
  });

  it('keeps accented letters so non-english campaigns survive', () => {
    expect(slugifyUtmValue('Été 2026 !!')).toBe('été-2026');
  });

  it('drops punctuation and collapses the hyphens it leaves behind', () => {
    expect(slugifyUtmValue('Black Friday / Promo')).toBe('black-friday-promo');
  });

  it('collapses repeated hyphens', () => {
    expect(slugifyUtmValue('a---b')).toBe('a-b');
  });

  it('trims leading and trailing hyphens', () => {
    expect(slugifyUtmValue('--hello--')).toBe('hello');
  });

  it('keeps underscores and dots, which analytics tools accept', () => {
    expect(slugifyUtmValue('spring_sale.v2')).toBe('spring_sale.v2');
  });

  it('returns an empty string for whitespace-only input', () => {
    expect(slugifyUtmValue('   ')).toBe('');
  });

  it('returns an empty string when nothing survives slugification', () => {
    expect(slugifyUtmValue('!!!')).toBe('');
  });
});

describe('normalizeBaseUrl', () => {
  it('prefixes https when the scheme is missing', () => {
    expect(normalizeBaseUrl('shop.example.com/promo')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('leaves an https url untouched', () => {
    expect(normalizeBaseUrl('https://shop.example.com/promo')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('allows http', () => {
    expect(normalizeBaseUrl('http://localhost:3000/a/b')).toEqual({
      ok: true,
      url: 'http://localhost:3000/a/b',
    });
  });

  it('trims surrounding whitespace before parsing', () => {
    expect(normalizeBaseUrl('  https://shop.example.com/promo  ')).toEqual({
      ok: true,
      url: 'https://shop.example.com/promo',
    });
  });

  it('rejects an empty value', () => {
    expect(normalizeBaseUrl('   ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('rejects a value the url parser cannot read', () => {
    expect(normalizeBaseUrl('not a url')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rejects ftp', () => {
    expect(normalizeBaseUrl('ftp://example.com/f')).toEqual({
      ok: false,
      reason: 'unsupported-scheme',
    });
  });

  it('rejects javascript, which must never reach a stored clickable url', () => {
    expect(normalizeBaseUrl('javascript:alert(1)')).toEqual({
      ok: false,
      reason: 'unsupported-scheme',
    });
  });
});

describe('buildUtmUrl', () => {
  const params = {
    utmSource: 'newsletter',
    utmMedium: 'email',
    utmCampaign: 'ete',
  };

  it('appends the three parameters to a bare url', () => {
    expect(buildUtmUrl('https://shop.example.com/promo', params)).toBe(
      'https://shop.example.com/promo?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('preserves an existing non-utm parameter', () => {
    expect(buildUtmUrl('https://shop.example.com/promo?ref=nl', params)).toBe(
      'https://shop.example.com/promo?ref=nl&utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('overwrites a pre-existing utm parameter in place', () => {
    expect(buildUtmUrl('https://shop.example.com/promo?utm_source=old', params)).toBe(
      'https://shop.example.com/promo?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });

  it('keeps the fragment at the very end', () => {
    expect(
      buildUtmUrl('https://shop.example.com/promo?ref=nl&utm_source=old#offre', params),
    ).toBe(
      'https://shop.example.com/promo?ref=nl&utm_source=newsletter&utm_medium=email&utm_campaign=ete#offre',
    );
  });

  it('percent-encodes accented values', () => {
    expect(
      buildUtmUrl('https://shop.example.com/promo', { ...params, utmSource: 'été' }),
    ).toBe(
      'https://shop.example.com/promo?utm_source=%C3%A9t%C3%A9&utm_medium=email&utm_campaign=ete',
    );
  });

  it('preserves the port and path', () => {
    expect(buildUtmUrl('http://localhost:3000/a/b', params)).toBe(
      'http://localhost:3000/a/b?utm_source=newsletter&utm_medium=email&utm_campaign=ete',
    );
  });
});

describe('limits', () => {
  it('caps a utm value at 100 characters', () => {
    expect(UTM_VALUE_MAX).toBe(100);
  });

  it('caps a base url at 2000 characters', () => {
    expect(BASE_URL_MAX).toBe(2000);
  });
});
