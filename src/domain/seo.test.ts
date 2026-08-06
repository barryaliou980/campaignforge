import { describe, expect, it } from 'vitest';

import {
  SEO_DESCRIPTION_RANGE,
  SEO_TITLE_RANGE,
  buildSeoPrompt,
  getLengthVerdict,
  normalizeKeyword,
} from './seo';

describe('normalizeKeyword', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeKeyword('  running shoes  ')).toBe('running shoes');
  });

  it('collapses repeated inner whitespace', () => {
    expect(normalizeKeyword('running\t\n  shoes')).toBe('running shoes');
  });

  it('returns an empty string when the input is only whitespace', () => {
    expect(normalizeKeyword('   ')).toBe('');
  });
});

describe('getLengthVerdict', () => {
  const range = { min: 30, max: 60 };

  it('flags a value below the minimum as too short', () => {
    expect(getLengthVerdict('a'.repeat(29), range)).toBe('too-short');
  });

  it('accepts a value inside the comfortable band', () => {
    expect(getLengthVerdict('a'.repeat(30), range)).toBe('ideal');
    expect(getLengthVerdict('a'.repeat(50), range)).toBe('ideal');
  });

  it('warns when the value approaches the maximum', () => {
    expect(getLengthVerdict('a'.repeat(56), range)).toBe('near-limit');
    expect(getLengthVerdict('a'.repeat(60), range)).toBe('near-limit');
  });

  it('rejects a value past the maximum', () => {
    expect(getLengthVerdict('a'.repeat(61), range)).toBe('over-limit');
  });

  it('treats an empty value as too short rather than throwing', () => {
    expect(getLengthVerdict('', range)).toBe('too-short');
  });

  it('counts characters, not bytes, for non-ascii input', () => {
    expect(getLengthVerdict('é'.repeat(35), range)).toBe('ideal');
  });
});

describe('SEO ranges', () => {
  it('caps the title at 60 characters', () => {
    expect(SEO_TITLE_RANGE.max).toBe(60);
  });

  it('caps the meta description at 155 characters', () => {
    expect(SEO_DESCRIPTION_RANGE.max).toBe(155);
  });

  it('keeps every minimum below its maximum', () => {
    expect(SEO_TITLE_RANGE.min).toBeLessThan(SEO_TITLE_RANGE.max);
    expect(SEO_DESCRIPTION_RANGE.min).toBeLessThan(SEO_DESCRIPTION_RANGE.max);
  });
});

describe('buildSeoPrompt', () => {
  it('embeds the keyword', () => {
    expect(buildSeoPrompt('running shoes')).toContain('running shoes');
  });

  it('states both character budgets so the model can respect them', () => {
    const prompt = buildSeoPrompt('running shoes');

    expect(prompt).toContain(String(SEO_TITLE_RANGE.max));
    expect(prompt).toContain(String(SEO_DESCRIPTION_RANGE.max));
  });

  it('asks the model to answer in the language of the keyword', () => {
    expect(buildSeoPrompt('chaussures de running')).toMatch(/language/i);
  });

  it('normalizes the keyword before embedding it', () => {
    expect(buildSeoPrompt('  running   shoes ')).toContain('running shoes');
  });

  it('does not import framework code, so it runs in a plain node test', () => {
    expect(typeof buildSeoPrompt).toBe('function');
  });
});
