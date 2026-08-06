import { countCharacters, getLengthVerdict, type LengthRange, type LengthVerdict } from '@/domain/seo';
import { cn } from '@/lib/utils';

const VERDICT_STYLE: Record<LengthVerdict, string> = {
  'too-short': 'text-muted-foreground',
  ideal: 'text-valid',
  'near-limit': 'text-warning',
  'over-limit': 'text-destructive',
};

const VERDICT_LABEL: Record<LengthVerdict, string> = {
  'too-short': 'below the recommended length',
  ideal: 'within the recommended length',
  'near-limit': 'close to the limit',
  'over-limit': 'over the limit',
};

interface CharacterMeterProps {
  /** Referenced by the field's `aria-describedby`, so the count is announced on focus. */
  id: string;
  value: string;
  range: LengthRange;
}

/**
 * Live character budget for an SEO field. Deliberately not an `aria-live` region:
 * announcing every keystroke would flood a screen reader. The field points at it
 * with `aria-describedby` instead, so the count is read on focus.
 */
export function CharacterMeter({ id, value, range }: CharacterMeterProps) {
  const count = countCharacters(value);
  const verdict = getLengthVerdict(value, range);

  return (
    <p id={id} data-slot="counter" className={cn('text-xs', VERDICT_STYLE[verdict])}>
      <span className="font-medium">
        {count}/{range.max}
      </span>{' '}
      characters — {VERDICT_LABEL[verdict]}
    </p>
  );
}
