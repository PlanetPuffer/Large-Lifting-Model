import { Skeleton } from "@/components/ui/skeleton";
import { doseOf, formatSeconds, type Dose } from "@/lib/format";
import { SECTIONS } from "@/lib/labels";
import type { Exercise } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Change, Row } from "./diff";

export function ExerciseSections({ exercises }: { exercises: Exercise[] }) {
  let start = 1;
  return (
    <div className="grid gap-4">
      {SECTIONS.map(({ value, label }) => {
        const rows = exercises.filter((exercise) => exercise.section === value).map((exercise): Row => ({ exercise, change: "same" }));
        if (rows.length === 0) return null;
        const card = <SectionCard key={value} label={label} rows={rows} start={start} />;
        start += rows.length;
        return card;
      })}
    </div>
  );
}

export function SectionCard({ label, rows, start }: { label: string; rows: Row[]; start: number }) {
  return (
    <section aria-label={label} className="overflow-hidden rounded-xl border bg-surface">
      <header className="flex items-baseline justify-between gap-4 px-5 pb-1 pt-4 sm:px-6">
        <h3 className="eyebrow">{label}</h3>
        <span className="text-xs text-muted">
          {rows.length} {rows.length === 1 ? "exercise" : "exercises"}
        </span>
      </header>
      <ol className="divide-y">
        {rows.map((row, index) => (
          <ExerciseRow key={`${row.exercise.name}-${index}`} row={row} number={start + index} />
        ))}
      </ol>
    </section>
  );
}

const CHANGE_STYLE: Record<Exclude<Change, "same">, { label: string; row: string; bar: string; badge: string }> = {
  added: { label: "New", row: "bg-accent/[0.06]", bar: "bg-accent-ink", badge: "bg-accent text-accent-fg" },
  removed: { label: "Removed", row: "bg-danger/[0.05]", bar: "bg-danger-ink", badge: "bg-danger/15 text-danger-ink" },
  changed: { label: "Changed", row: "bg-warn/[0.07]", bar: "bg-warn-ink", badge: "bg-warn/20 text-warn-ink" },
};

function ExerciseRow({ row, number }: { row: Row; number: number }) {
  const { exercise, change, was } = row;
  const style = change === "same" ? null : CHANGE_STYLE[change];
  return (
    <li className={cn("relative grid grid-cols-[1.75rem_minmax(0,1fr)_auto] gap-x-3 px-5 py-4 sm:px-6", style?.row)}>
      {style && <span aria-hidden="true" className={cn("absolute inset-y-3 left-0 w-[3px] rounded-r-full", style.bar)} />}
      <span aria-hidden="true" className="stat pt-1 text-base text-muted">
        {String(number).padStart(2, "0")}
      </span>
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "text-[15px] font-semibold leading-snug",
              change === "removed" && "text-muted line-through decoration-danger-ink/70",
            )}
          >
            {exercise.name}
          </span>
          {style && (
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider", style.badge)}>
              {style.label}
            </span>
          )}
        </p>
        {exercise.cue && <p className="mt-1 text-[13px] leading-snug text-muted">{exercise.cue}</p>}
        {was && <p className="mt-1.5 text-xs font-medium text-warn-ink">{changeNote(was, exercise)}</p>}
      </div>
      <div className="text-right">
        <DoseView dose={doseOf(exercise)} />
        {exercise.rest_seconds ? (
          <p className="mt-1 whitespace-nowrap text-xs text-muted">Rest {formatSeconds(exercise.rest_seconds)}</p>
        ) : null}
      </div>
    </li>
  );
}

function DoseView({ dose }: { dose: Dose }) {
  if (!dose.amount) return null;
  return (
    <>
      <p className="stat whitespace-nowrap text-2xl">
        {dose.sets && (
          <>
            {dose.sets}
            <span className="mx-0.5 font-sans text-base font-medium not-italic text-muted">×</span>
          </>
        )}
        {dose.amount}
      </p>
      {dose.note && <p className="mt-0.5 whitespace-nowrap text-xs text-muted">{dose.note}</p>}
    </>
  );
}

/** "Was 3×10, rest 1:00", "New cue", or both: what changed since the version before. */
function changeNote(was: Exercise, now: Exercise) {
  const before = describe(was);
  return [before !== describe(now) && `Was ${before}`, was.cue !== now.cue && "New cue"].filter(Boolean).join(" · ");
}

/** "3×10 each side, rest 75s", for the line that says what a changed exercise used to be. */
function describe(exercise: Exercise) {
  const dose = doseOf(exercise);
  const amount = [dose.sets ? `${dose.sets}×${dose.amount}` : dose.amount, dose.note].filter(Boolean).join(" ");
  return [amount, exercise.rest_seconds ? `rest ${formatSeconds(exercise.rest_seconds)}` : null].filter(Boolean).join(", ");
}

export function ExerciseSkeleton() {
  return (
    <div className="grid gap-4" aria-hidden="true">
      {[2, 4, 2].map((count, section) => (
        <div key={section} className="overflow-hidden rounded-xl border bg-surface">
          <div className="flex justify-between px-5 pb-2 pt-5 sm:px-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-3 w-16" />
          </div>
          <div className="divide-y">
            {Array.from({ length: count }, (_, row) => (
              <div key={row} className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] gap-x-3 px-5 py-4 sm:px-6">
                <Skeleton className="h-4 w-5" />
                <div className="grid gap-2">
                  <Skeleton className="h-4" style={{ width: `${45 + ((section * 3 + row * 7) % 4) * 12}%` }} />
                  <Skeleton className="h-3 w-4/5" />
                </div>
                <Skeleton className="h-7 w-14" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
