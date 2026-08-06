/**
 * SEO business rules: character budgets, the verdict shown by the meters, and the
 * prompt handed to the generator.
 *
 * Pure by contract - no framework imports, no I/O - so it stays testable in a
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

/** Share of the budget that turns a meter amber before it tips over. */
const NEAR_LIMIT_RATIO = 0.08;

export type LengthVerdict = 'too-short' | 'ideal' | 'near-limit' | 'over-limit';

/** Counts code points, not bytes, so accented copy is not penalised. */
export function countCharacters(value: string): number {
  return [...value].length;
}

/**
 * The last length still counted as comfortable. Exported because the meter draws
 * the amber zone from here to the maximum, and a meter drawn from a second copy
 * of the ratio would eventually disagree with the verdict it sits under.
 */
export function getNearLimitThreshold(range: LengthRange): number {
  return range.max - Math.round(range.max * NEAR_LIMIT_RATIO);
}

export function getLengthVerdict(value: string, range: LengthRange): LengthVerdict {
  const length = countCharacters(value);
  const nearLimitFrom = getNearLimitThreshold(range);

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
