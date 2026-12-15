import type { UseQueryResult } from "@tanstack/react-query";
import { ArrowRight, ArrowUpRight, Check, Flame } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { MetaLine } from "@/components/MetaLine";
import { PageHeader } from "@/components/PageHeader";
import { Stars } from "@/components/Stars";
import { Stat } from "@/components/Stat";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeDay } from "@/lib/format";
import { TYPE_ICONS } from "@/lib/icons";
import { WORKOUT_TYPES, labelOf } from "@/lib/labels";
import { useProfile, useRecommendation, useWorkouts } from "@/lib/queries";
import { requestMeta } from "@/lib/request";
import type { WorkoutSummary } from "@/lib/types";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { WorkoutRow } from "@/features/history/Timeline";
import { cn } from "@/lib/utils";
import { minutesOf, thisWeek, weekStreak, weeklyTotals } from "@/lib/weeks";

type WorkoutsQuery = UseQueryResult<WorkoutSummary[]>;

export default function TodayPage() {
  useDocumentTitle("Today");
  const { data: profile } = useProfile();
  const workouts = useWorkouts();
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="grid gap-10">
      <PageHeader eyebrow={today} title={profile?.first_name ? `Ready, ${profile.first_name}?` : "Ready?"} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <RecommendationCard />
        <div className="grid content-start gap-6">
          <WeekCard query={workouts} />
          <LastWorkoutCard query={workouts} />
        </div>
      </div>
      <RecentWorkouts workouts={workouts.data?.slice(1, 4) ?? []} />
    </div>
  );
}

function RecentWorkouts({ workouts }: { workouts: WorkoutSummary[] }) {
  if (workouts.length === 0) return null;
  return (
    <section aria-labelledby="recent-title" className="grid gap-3">
      <div className="flex items-center justify-between gap-4 px-1">
        <h2 id="recent-title" className="eyebrow">
          Before that
        </h2>
        <Link to="/history" className="rounded-sm text-sm font-semibold text-accent-ink hover:underline">
          All history
        </Link>
      </div>
      <ol className="divide-y overflow-hidden rounded-xl border bg-surface">
        {workouts.map((workout) => (
          <WorkoutRow key={workout.id} workout={workout} />
        ))}
      </ol>
    </section>
  );
}

function RecommendationCard() {
  const recommendation = useRecommendation();
  const navigate = useNavigate();

  if (recommendation.isPending) {
    return (
      <div role="status" aria-label="Loading today's pick" className="grid content-start gap-5 rounded-xl border bg-surface p-6 sm:p-8 lg:p-10">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-12 w-4/5" />
        <Skeleton className="h-12 w-3/5" />
        <Skeleton className="h-4 w-full max-w-md" />
        <Skeleton className="mt-4 h-14 w-56 rounded-full" />
      </div>
    );
  }

  if (recommendation.isError) {
    return (
      <div role="alert" className="grid content-start justify-items-start gap-4 rounded-xl border bg-surface p-6 sm:p-8 lg:p-10">
        <p className="eyebrow">Today's pick</p>
        <p className="display text-3xl">Couldn't get today's pick</p>
        <p className="text-sm text-muted">{recommendation.error.message}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void recommendation.refetch()}>
            Try again
          </Button>
          <Button variant="ghost" asChild>
            <Link to="/build">Build your own</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { kind, headline, reason, request } = recommendation.data;
  return (
    <section
      aria-labelledby="pick-title"
      className="relative isolate overflow-hidden rounded-xl border bg-surface p-6 sm:p-8 lg:p-10"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-28 -z-10 size-96 rounded-full bg-accent/15 blur-3xl" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -right-8 -z-10 text-fg/[0.04] [&_svg]:size-64 [&_svg]:stroke-[1.25]"
      >
        {TYPE_ICONS[request.workout_type]}
      </span>
      <div className="grid gap-6">
        <p className="eyebrow flex items-center gap-2.5">
          <span aria-hidden="true" className="size-2 rounded-full bg-accent shadow-glow" />
          {kind === "starter" ? "Start here" : "Today's pick"}
        </p>
        <h2 id="pick-title" className="display text-[2.5rem] sm:text-5xl xl:text-[3.5rem]">
          {headline}
        </h2>
        <p className="max-w-lg text-[15px] leading-relaxed text-muted">{reason}</p>
        <MetaLine items={requestMeta(request)} />
        <div className="pt-2">
          <Button size="lg" className="group" onClick={() => navigate("/build", { state: { request } })}>
            Build this workout
            <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
          </Button>
        </div>
      </div>
    </section>
  );
}

function WeekCard({ query }: { query: WorkoutsQuery }) {
  const workouts = query.data ?? [];
  const days = thisWeek(workouts);
  const week = weeklyTotals(workouts, new Date(), 1)[0];
  const streak = weekStreak(workouts);

  return (
    <section aria-labelledby="week-title" className="rounded-xl border bg-surface p-6">
      <div className="flex items-center justify-between gap-4">
        <h2 id="week-title" className="eyebrow">
          This week
        </h2>
        {streak > 0 && (
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Flame aria-hidden="true" className="size-4 text-accent-ink" />
            {streak}-week streak
          </p>
        )}
      </div>
      {query.isPending ? (
        <Skeleton className="mt-5 h-16" />
      ) : (
        <ol className="mt-5 grid grid-cols-7 gap-1">
          {days.map(({ date, count, today }) => {
            const future = !today && date.getTime() > Date.now();
            const label = date.toLocaleDateString(undefined, { weekday: "long" });
            return (
              <li key={date.toISOString()} className="grid justify-items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("text-[11px] font-semibold uppercase text-muted", today && "text-fg")}
                >
                  {date.toLocaleDateString(undefined, { weekday: "narrow" })}
                </span>
                <span
                  className={cn(
                    "grid size-9 place-items-center rounded-full text-[13px] font-semibold tabular-nums",
                    count > 0 ? "bg-accent text-accent-fg" : "bg-raised text-muted",
                    today && count === 0 && "ring-2 ring-inset ring-accent-ink text-fg",
                    future && "opacity-40",
                  )}
                >
                  {count > 0 ? <Check aria-hidden="true" className="size-4 stroke-[3]" /> : <span aria-hidden="true">{date.getDate()}</span>}
                  <span className="sr-only">
                    {label}
                    {today ? ", today" : ""}: {count > 0 ? "trained" : "rest"}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-5">
        <Stat label="Workouts" value={query.isPending ? null : week.count} />
        <Stat label="Minutes" value={query.isPending ? null : week.minutes} />
      </dl>
    </section>
  );
}

function LastWorkoutCard({ query }: { query: WorkoutsQuery }) {
  if (query.isPending) return <Skeleton className="h-44 rounded-xl" />;
  const last = query.data?.[0];

  if (!last) {
    return (
      <section aria-labelledby="last-title" className="grid justify-items-start gap-3 rounded-xl border border-dashed p-6">
        <h2 id="last-title" className="eyebrow">
          Last workout
        </h2>
        <p className="text-[15px] text-muted">Nothing logged yet. Your first workout will show up here.</p>
        <Button variant="secondary" size="sm" asChild className="mt-1">
          <Link to="/build">Build your first</Link>
        </Button>
      </section>
    );
  }

  return (
    <Link
      to={`/workouts/${last.id}`}
      className="group grid gap-3 rounded-xl border bg-surface p-6 transition-colors hover:border-fg/25"
    >
      <span className="flex items-center justify-between gap-4">
        <span className="eyebrow">Last workout</span>
        <ArrowUpRight aria-hidden="true" className="size-5 text-muted transition-colors group-hover:text-accent-ink" />
      </span>
      <span className="display text-3xl">{last.title}</span>
      <MetaLine
        items={[
          relativeDay(last.completed_at ?? last.created),
          `${minutesOf(last)} min`,
          labelOf(WORKOUT_TYPES, last.workout_type),
        ]}
      />
      <span className="flex items-center gap-3 text-sm text-muted">
        {last.rating ? <Stars rating={last.rating} /> : null}
        {last.completed_at ? "Done" : "Not done yet"}
      </span>
    </Link>
  );
}
