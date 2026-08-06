import { Card, CardContent } from '@/components/ui/card';

interface WorkingRailProps {
  /** What is running right now, in the same voice as the section labels. */
  label: string;
  /** One line on what to expect while it runs. */
  note: string;
}

/**
 * The wait state for a generation. It rides the same rail as the character
 * meters rather than faking the shape of the result: a skeleton that promises
 * three fields is a lie until the model has answered.
 */
export function WorkingRail({ label, note }: WorkingRailProps) {
  return (
    <Card aria-busy="true">
      <CardContent className="grid gap-3">
        <p className="eyebrow text-foreground">{label}</p>

        <div className="bg-meter-rail relative h-1.5 w-full overflow-hidden rounded-full">
          <span className="bg-foreground animate-sweep absolute inset-y-0 left-0 w-1/5 rounded-full" />
        </div>

        <p className="text-muted-foreground text-sm">{note}</p>
      </CardContent>
    </Card>
  );
}
