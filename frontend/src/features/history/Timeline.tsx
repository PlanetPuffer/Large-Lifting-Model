import { useState } from "react";
import { Link } from "react-router-dom";
import { Stars } from "@/components/Stars";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { TYPE_ICONS } from "@/lib/icons";
import { DIFFICULTIES, WORKOUT_TYPES, labelOf } from "@/lib/labels";
import type { WorkoutSummary, WorkoutType } from "@/lib/types";
import { cn } from "@/lib/utils";
import { minutesOf } from "@/lib/weeks";

type Status = "all" | "done" | "open";

const STATUSES: { value: Status; label: string }[] = [
  { value: "all", label: "All" },
  { value: "done", label: "Done" },
  { value: "open", label: "Not done" },
];

const dateOf = (workout: WorkoutSummary) => new Date(workout.completed_at ?? workout.created);

export function Timeline({ workouts }: { workouts: WorkoutSummary[] }) {
  const [type, setType] = useState<WorkoutType | "all">("all");
  const [status, setStatus] = useState<Status>("all");

  const types = WORKOUT_TYPES.filter((option) => workouts.some((workout) => workout.workout_type === option.value));
  // The API lists by creation; the timeline goes by the day a workout was done, so re-sort before grouping by month.
  const shown = workouts
    .filter(
      (workout) =>
        (type === "all" || workout.workout_type === type) &&
        (status === "all" || (status === "done") === (workout.completed_at !== null)),
    )
    .sort((a, b) => dateOf(b).getTime() - dateOf(a).getTime());

  const months: { label: string; workouts: WorkoutSummary[] }[] = [];
  for (const workout of shown) {
    const label = dateOf(workout).toLocaleDateString(undefined, { month: "long", year: "numeric" });
    if (months.at(-1)?.label === label) months.at(-1)!.workouts.push(workout);
    else months.push({ label, workouts: [workout] });
  }

  return (
    <section aria-labelledby="timeline-title" className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="timeline-title" className="display text-3xl">
          All workouts
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="type-filter" className="sr-only">
            Type
          </label>
          <Select
            id="type-filter"
            value={type}
            onChange={(event) => setType(event.target.value as WorkoutType | "all")}
            className="h-10 w-auto rounded-full pl-4 text-[13px] font-semibold"
          >
            <option value="all">All types</option>
            {types.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
          <div role="group" aria-label="Status" className="inline-flex rounded-full border bg-raised p-1">
            {STATUSES.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={status === option.value}
                onClick={() => setStatus(option.value)}
                className={cn(
                  "h-8 rounded-full px-3.5 text-[13px] font-semibold text-muted transition-colors hover:text-fg focus-visible:ring-offset-0",
                  status === option.value && "bg-accent text-accent-fg hover:text-accent-fg",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="grid justify-items-center gap-3 rounded-xl border border-dashed px-6 py-12 text-center">
          <p className="text-[15px] text-muted">No workouts match these filters.</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setType("all");
              setStatus("all");
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        months.map((month) => (
          <div key={month.label} className="grid gap-2">
            <h3 className="eyebrow px-1">{month.label}</h3>
            <ol className="divide-y overflow-hidden rounded-xl border bg-surface">
              {month.workouts.map((workout) => (
                <WorkoutRow key={workout.id} workout={workout} />
              ))}
            </ol>
          </div>
        ))
      )}
    </section>
  );
}

export function WorkoutRow({ workout }: { workout: WorkoutSummary }) {
  const date = dateOf(workout);
  const done = workout.completed_at !== null;
  return (
    <li>
      <Link
        to={`/workouts/${workout.id}`}
        className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-fg/[0.03] focus-visible:ring-inset focus-visible:ring-offset-0 sm:px-5"
      >
        <span className="grid justify-items-center">
          <span className="stat text-[1.75rem]">{date.getDate()}</span>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted">
            {date.toLocaleDateString(undefined, { weekday: "short" })}
          </span>
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 text-[15px] font-semibold leading-snug">{workout.title}</span>
          <span className="mt-1 flex items-center gap-1.5 text-[13px] text-muted">
            <span aria-hidden="true" className="[&_svg]:size-3.5">
              {TYPE_ICONS[workout.workout_type]}
            </span>
            <span className="truncate">
              {labelOf(WORKOUT_TYPES, workout.workout_type)}
              <span className="hidden sm:inline"> · {labelOf(DIFFICULTIES, workout.difficulty)}</span> ·{" "}
              {minutesOf(workout)} min
            </span>
          </span>
        </span>
        <span className="grid justify-items-end">
          {done ? (
            workout.rating ? (
              <Stars rating={workout.rating} />
            ) : (
              <span className="text-xs font-semibold text-accent-ink">Done</span>
            )
          ) : (
            <span className="rounded-full border px-2.5 py-1 text-[11px] font-semibold text-muted">Not done</span>
          )}
        </span>
      </Link>
    </li>
  );
}
