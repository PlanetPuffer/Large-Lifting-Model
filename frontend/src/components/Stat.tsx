import { cn } from "@/lib/utils";

type StatProps = {
  label: string;
  value: number | string | null;
  unit?: string;
  className?: string;
};

/** A big tabular number with its label, e.g. 178 cm. Shows a dash when there is no value. */
export function Stat({ label, value, unit, className }: StatProps) {
  const empty = value === null || value === "";
  return (
    <div className={cn("grid gap-2", className)}>
      <dt className="eyebrow">{label}</dt>
      <dd className="flex items-baseline gap-1.5">
        <span className={cn("stat text-4xl sm:text-5xl", empty && "text-muted")}>{empty ? "–" : value}</span>
        {!empty && unit && <span className="text-sm font-semibold uppercase text-muted">{unit}</span>}
      </dd>
    </div>
  );
}
