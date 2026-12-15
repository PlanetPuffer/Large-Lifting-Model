import { History } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useWorkouts } from "@/lib/queries";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { completedOnly, minutesOf, typeSplit, weeklyTotals } from "@/lib/weeks";
import { TypeSplitChart, WeeklyChart } from "./Charts";
import { Timeline } from "./Timeline";

export default function HistoryPage() {
  useDocumentTitle("History");
  const workouts = useWorkouts();

  if (workouts.isPending) {
    return (
      <div className="grid gap-10">
        <PageHeader eyebrow="Your training" title="History" />
        <div role="status" aria-label="Loading history" className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-72 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (workouts.isError) {
    return (
      <div className="grid gap-10">
        <PageHeader eyebrow="Your training" title="History" />
        <div role="alert" className="grid justify-items-start gap-4">
          <p className="text-[15px] text-muted">{workouts.error.message}</p>
          <Button variant="secondary" onClick={() => void workouts.refetch()}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const all = workouts.data;
  if (all.length === 0) {
    return (
      <div className="grid gap-10">
        <PageHeader eyebrow="Your training" title="History" />
        <EmptyHistory />
      </div>
    );
  }

  const completed = completedOnly(all);
  const minutes = completed.reduce((sum, workout) => sum + minutesOf(workout), 0);
  const weeks = weeklyTotals(all);

  return (
    <div className="grid gap-10">
      <PageHeader
        eyebrow="Your training"
        title="History"
        description={`${completed.length} of ${all.length} workouts done, ${minutes.toLocaleString()} minutes trained in all.`}
      />
      <section aria-labelledby="trends-title" className="grid gap-4">
        <h2 id="trends-title" className="eyebrow px-1">
          Last 8 weeks
        </h2>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <WeeklyChart title="Workouts per week" weeks={weeks} metric="count" />
          <WeeklyChart title="Minutes per week" weeks={weeks} metric="minutes" />
          <TypeSplitChart split={typeSplit(all)} className="md:col-span-2 xl:col-span-1" />
        </div>
      </section>
      <Timeline workouts={all} />
    </div>
  );
}

const GHOST_BARS = [30, 55, 40, 70, 45, 80, 60, 90];

function EmptyHistory() {
  return (
    <section
      aria-labelledby="empty-title"
      className="relative overflow-hidden rounded-xl border bg-surface px-6 pb-0 pt-14 text-center sm:pt-20"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(var(--accent)/0.12),transparent_60%)]"
      />
      <div className="relative mx-auto grid max-w-md justify-items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-accent/15 text-accent-ink">
          <History aria-hidden="true" className="size-6" />
        </span>
        <h2 id="empty-title" className="display text-4xl">
          No workouts yet
        </h2>
        <p className="text-[15px] leading-relaxed text-muted">
          Build your first one and it lands here, with your weekly trends and the mix of training you do.
        </p>
        <Button asChild size="lg" className="mt-2">
          <Link to="/build">Build a workout</Link>
        </Button>
      </div>
      <div aria-hidden="true" className="relative mx-auto mt-12 flex h-28 max-w-md items-end gap-3 border-b border-dashed px-4">
        {GHOST_BARS.map((height, index) => (
          <span key={index} className="flex-1 rounded-t-[4px] border border-b-0 border-dashed bg-fg/[0.03]" style={{ height: `${height}%` }} />
        ))}
      </div>
    </section>
  );
}
