/**
 * SEO business rules: character budgets, the verdict shown by the meters, and the
 * prompt handed to the generator.
 *
 * Pure by contract — no framework imports, no I/O — so it stays testable in a
 * plain Node process.
 */

export interface LengthRange {
  readonly min: number;
  readonly max: number;
}

/** Google truncates SERP titles around 60 characters. */
export const SEO_TITLE_RANGE: LengthRange = { min: 30, max: 60 };

/** Meta descriptions get cut around 155 characters on desktop results. */
export const SEO_DESCRIPTION_RANGE: LengthRange = { min: 70, max: 155 };

export const KEYWORD_RANGE: LengthRange = { min: 2, max: 80 };

/** Share of the budget that turns a meter amber before it tips over. */
const NEAR_LIMIT_RATIO = 0.08;

export type LengthVerdict = 'too-short' | 'ideal' | 'near-limit' | 'over-limit';

export function normalizeKeyword(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

/** Counts code points, not bytes, so accented copy is not penalised. */
export function countCharacters(value: string): number {
  return [...value].length;
}

export function getLengthVerdict(value: string, range: LengthRange): LengthVerdict {
  const length = countCharacters(value);
  const nearLimitFrom = range.max - Math.round(range.max * NEAR_LIMIT_RATIO);

  if (length > range.max) {
    return 'over-limit';
  }

  if (length > nearLimitFrom) {
    return 'near-limit';
  }

  if (length < range.min) {
    return 'too-short';
  }

  return 'ideal';
}

export function buildSeoPrompt(keyword: string): string {
  const target = normalizeKeyword(keyword);

  return [
    'You are an SEO copywriter. Write search-engine metadata for a single web page.',
    `Target keyword: "${target}"`,
    '',
    'Rules:',
    `- The title includes the keyword, reads naturally, and stays between ${SEO_TITLE_RANGE.min} and ${SEO_TITLE_RANGE.max} characters.`,
    `- The meta description expands on the title, uses the keyword once, and stays between ${SEO_DESCRIPTION_RANGE.min} and ${SEO_DESCRIPTION_RANGE.max} characters.`,
    '- Write both fields in the same language as the keyword.',
    '- Plain text only: no surrounding quotes, no markdown, no emoji.',
    '- Never exceed the character budgets — a shorter result beats a truncated one.',
  ].join('\n');
}
