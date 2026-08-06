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
        <div className="bg-meter-rail relative h-1.5 w-full rounded-full">
          {/* Comfortable band: long enough to say something, short enough to survive the cut. */}
          <span
            className="bg-meter-band absolute inset-y-0"
            style={{ left: at(range.min), right: `calc(100% - ${at(nearFrom)})` }}
          />

          {/* Everything past the limit is out of bounds, drawn as such. */}
          <span
            className="absolute inset-y-0 right-0 rounded-r-full opacity-70"
            style={{
              left: at(range.max),
              backgroundImage:
                'repeating-linear-gradient(45deg, transparent 0 2px, var(--color-border) 2px 3px)',
            }}
          />

          <span
            className={cn(
              'absolute inset-y-0 left-0 rounded-full transition-[width] duration-150',
              VERDICT_FILL[verdict],
            )}
            style={{ width: at(count) }}
          />

          <span
            className="bg-border absolute -top-1 bottom-0 w-px"
            style={{ left: at(range.min) }}
          />
          <span
            className="bg-foreground absolute -top-1 -bottom-1 w-px"
            style={{ left: at(range.max) }}
          />
        </div>

        {/* The two numbers that actually matter, parked under their own ticks. */}
        <div className="relative h-3">
          <span
            className="text-muted-foreground absolute -translate-x-1/2 font-mono text-[0.625rem] leading-none tabular-nums"
            style={{ left: at(range.min) }}
          >
            {range.min}
          </span>
          <span
            className="text-foreground absolute -translate-x-1/2 font-mono text-[0.625rem] leading-none font-medium tabular-nums"
            style={{ left: at(range.max) }}
          >
            {range.max}
          </span>
        </div>
      </div>

      <p
        aria-hidden="true"
        className={cn(
          'flex items-baseline justify-between gap-3 font-mono text-[0.6875rem] leading-none tracking-[0.06em]',
          VERDICT_TEXT[verdict],
        )}
      >
        <span className="uppercase">{noteFor(verdict, count, range)}</span>
        <span className="font-medium tabular-nums">{count}</span>
      </p>
    </div>
  );
}
