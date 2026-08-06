import { describe, expect, it } from 'vitest';

import { analyzeUrlSchema, pageAnalysisSchema } from '@/schemas/seo';

describe('analyzeUrlSchema', () => {
  it('canonicalises a bare host', () => {
    const result = analyzeUrlSchema.safeParse({ url: 'example.com/shoes' });

    expect(result.success && result.data.url).toBe('https://example.com/shoes');
  });

  it('turns a blocked address into a field error rather than an exception', () => {
    const result = analyzeUrlSchema.safeParse({ url: 'http://169.254.169.254' });

    expect(result.success).toBe(false);
    expect(!result.success && result.error.issues[0].message).toMatch(/public web address/i);
  });

  it('rejects a non-http scheme', () => {
    expect(analyzeUrlSchema.safeParse({ url: 'javascript:alert(1)' }).success).toBe(false);
  });

  it('rejects an empty submission', () => {
    expect(analyzeUrlSchema.safeParse({ url: '' }).success).toBe(false);
  });

  it('rejects non-string input instead of coercing it', () => {
    expect(analyzeUrlSchema.safeParse({ url: null }).success).toBe(false);
    expect(analyzeUrlSchema.safeParse({ url: 42 }).success).toBe(false);
  });
});

describe('pageAnalysisSchema', () => {
  const analysis = {
    description: 'A shop for runners with flat arches.',
    targetAudience: 'Runners who overpronate.',
    seoTitle: 'Best Running Shoes for Flat Feet',
    seoDescription: 'Compare arch support and price.',
  };

  it('accepts a complete analysis', () => {
    expect(pageAnalysisSchema.safeParse(analysis).success).toBe(true);
  });

  it('rejects an empty field from the model', () => {
    expect(pageAnalysisSchema.safeParse({ ...analysis, targetAudience: '   ' }).success).toBe(
      false,
    );
  });

  it('rejects a missing field from the model', () => {
    expect(pageAnalysisSchema.safeParse({ ...analysis, description: undefined }).success).toBe(
      false,
    );
  });
});
