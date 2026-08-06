import {
  countCharacters,
  getLengthVerdict,
  getNearLimitThreshold,
  type LengthRange,
  type LengthVerdict,
} from '@/domain/seo';
import { cn } from '@/lib/utils';

const VERDICT_FILL: Record<LengthVerdict, string> = {
  'too-short': 'bg-meter-idle',
  ideal: 'bg-meter-ideal',
  'near-limit': 'bg-meter-near',
  'over-limit': 'bg-meter-over',
};

const VERDICT_TEXT: Record<LengthVerdict, string> = {
  'too-short': 'text-muted-foreground',
  ideal: 'text-valid',
  'near-limit': 'text-warning',
  'over-limit': 'text-destructive',
};

/** Terse, sits under the ruler where the numbers are already visible. */
function noteFor(verdict: LengthVerdict, count: number, range: LengthRange): string {
  switch (verdict) {
    case 'too-short':
      return `${range.min} min`;
    case 'ideal':
      return 'in range';
    case 'near-limit':
      return 'near the cut';
    case 'over-limit':
      return `over by ${count - range.max}`;
  }
}

/** Full sentence, for the screen reader that gets no ruler. */
function descriptionFor(verdict: LengthVerdict, range: LengthRange): string {
  switch (verdict) {
    case 'too-short':
      return `below the recommended ${range.min}`;
    case 'ideal':
      return 'within the recommended length';
    case 'near-limit':
      return 'close to the limit';
    case 'over-limit':
      return 'over the limit';
  }
}

/** How far past the maximum the track keeps going, so overflow has somewhere to land. */
const OVERFLOW_HEADROOM = 0.15;

interface CharacterMeterProps {
  /** Referenced by the field's `aria-describedby`, so the count is announced on focus. */
  id: string;
  value: string;
  range: LengthRange;
  className?: string;
}

/**
 * The character budget drawn as a ruler rather than stated as a number: the
 * comfortable band is shaded, the limit is a hard tick, and anything past it
 * runs into the hatched overflow. The whole graphic is `aria-hidden` and paired
 * with a sentence for screen readers - announcing tick positions helps nobody.
 *
 * Deliberately not an `aria-live` region: the field points at it with
 * `aria-describedby`, so the count is read on focus instead of on every
 * keystroke.
 */
export function CharacterMeter({ id, value, range, className }: CharacterMeterProps) {
  const count = countCharacters(value);
  const verdict = getLengthVerdict(value, range);
  const nearFrom = getNearLimitThreshold(range);

  const scaleMax = range.max * (1 + OVERFLOW_HEADROOM);
  const at = (n: number) => `${Math.min(100, (n / scaleMax) * 100)}%`;

  return (
    <div id={id} data-slot="counter" className={cn('grid gap-1.5', className)}>
      <span className="sr-only">
        {count} of {range.max} characters - {descriptionFor(verdict, range)}
      </span>

      <div aria-hidden="true" className="grid gap-1">
        <div className="bg-muted relative h-2 w-full overflow-hidden rounded-full border border-border/40">
          {/* Target range band */}
          <span
            className="bg-primary/10 absolute inset-y-0"
            style={{ left: at(range.min), right: `calc(100% - ${at(nearFrom)})` }}
          />

          {/* Progress bar */}
          <span
            className={cn(
              'absolute inset-y-0 left-0 rounded-full transition-all duration-200',
              VERDICT_FILL[verdict],
            )}
            style={{ width: at(count) }}
          />

          {/* Min & Max marker ticks */}
          <span
            className="bg-muted-foreground/40 absolute top-0 bottom-0 w-px"
            style={{ left: at(range.min) }}
          />
          <span
            className="bg-foreground/60 absolute top-0 bottom-0 w-px"
            style={{ left: at(range.max) }}
          />
        </div>
      </div>

      <div
        aria-hidden="true"
        className={cn(
          'flex items-center justify-between gap-2 text-xs font-mono tracking-tight',
          VERDICT_TEXT[verdict],
        )}
      >
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="uppercase">{noteFor(verdict, count, range)}</span>
          <span className="text-muted-foreground/60">·</span>
          <span className="text-muted-foreground font-normal">
            {range.min}–{range.max} max
          </span>
        </span>
        <span className="font-semibold tabular-nums">
          {count} <span className="text-muted-foreground/70 font-normal">/ {range.max}</span>
        </span>
      </div>
    </div>
  );
}
