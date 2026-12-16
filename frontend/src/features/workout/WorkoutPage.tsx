import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CircleCheck, GitCompareArrows, Pencil, Trash2, Undo2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { MetaLine } from "@/components/MetaLine";
import { Stars } from "@/components/Stars";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { NotFoundPage } from "@/app/NotFoundPage";
import { ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { relativeDay } from "@/lib/format";
import { queryKeys, storeWorkout, useWorkout } from "@/lib/queries";
import { requestMeta } from "@/lib/request";
import { toast } from "@/lib/toast";
import type { Workout, WorkoutUpdate } from "@/lib/types";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AdjustPanel } from "./AdjustPanel";
import { CoachWorking } from "./CoachWorking";
import { CompareView } from "./CompareView";
import { ExerciseSections } from "./ExerciseSections";
import { LogDialog } from "./LogDialog";

const ADJUSTING = [
  "Reading your request…",
  "Swapping exercises…",
  "Rebalancing sets and rest…",
  "Checking the timing…",
] as const;

export default function WorkoutPage() {
  const id = Number(useParams().id);
  if (!Number.isInteger(id) || id < 1) return <NotFoundPage />;
  return <WorkoutLoader key={id} id={id} />;
}

function WorkoutLoader({ id }: { id: number }) {
  const query = useWorkout(id);
  if (query.data) return <WorkoutView workout={query.data} />;
  if (query.error instanceof ApiError && query.error.status === 404) return <NotFoundPage />;
  if (query.isError) {
    return (
      <div role="alert" className="grid justify-items-start gap-4 py-12">
        <h1 className="display text-4xl">Can't load this workout</h1>
        <p className="text-[15px] text-muted">{query.error.message}</p>
        <Button onClick={() => void query.refetch()}>Try again</Button>
      </div>
    );
  }
  return (
    <div role="status" aria-label="Loading workout" className="grid gap-6">
      <Skeleton className="h-3 w-48" />
      <Skeleton className="h-14 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="mt-4 h-64 rounded-xl" />
    </div>
  );
}

function WorkoutView({ workout }: { workout: Workout }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [comparing, setComparing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const loggedRef = useRef(false);

  const version = workout.versions[workout.selected_version];
  useDocumentTitle(version.title);

  const parent = version.based_on === null ? undefined : workout.versions[version.based_on];
  const before = comparing ? parent : undefined;

  // The control that had focus is often gone after these actions, so hand focus to the page title.
  const focusTitle = () => titleRef.current?.focus();

  const update = useMutation({
    mutationFn: (change: WorkoutUpdate) => endpoints.updateWorkout(workout.id, change),
    onSuccess: (updated) => storeWorkout(queryClient, updated),
  });

  const adjust = useMutation({
    mutationFn: (text: string) => endpoints.adjustWorkout(workout.id, text),
    onSuccess: (updated) => {
      storeWorkout(queryClient, updated);
      void queryClient.invalidateQueries({ queryKey: queryKeys.recommendation });
    },
  });

  const remove = useMutation({
    mutationFn: () => endpoints.deleteWorkout(workout.id),
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.workouts });
      void queryClient.invalidateQueries({ queryKey: queryKeys.recommendation });
      toast({ title: "Workout deleted" });
      // Dropping the cache while this page is still mounted would refetch the deleted workout.
      await navigate("/history", { replace: true });
      queryClient.removeQueries({ queryKey: queryKeys.workout(workout.id) });
    },
  });

  function selectVersion(index: number) {
    update.mutate({ selected_version: index }, { onSuccess: () => setComparing(false) });
  }

  function revert(index: number) {
    update.mutate(
      { selected_version: index },
      {
        onSuccess: () => {
          setComparing(false);
          focusTitle();
        },
      },
    );
  }

  function keepNew() {
    setComparing(false);
    focusTitle();
  }

  function saveLog(change: WorkoutUpdate) {
    update.mutate(change, {
      onSuccess: () => {
        toast({ title: change.completed ? "Workout logged" : "Marked as not done" });
        if (logging) {
          loggedRef.current = true;
          setLogging(false);
        } else {
          focusTitle();
        }
      },
    });
  }

  const done = workout.completed_at !== null;
  const updateError = update.error?.message ?? null;

  return (
    <div className="grid gap-8">
      <div className="grid gap-5">
        <div className="-my-2 flex items-center justify-between gap-4">
          <Link
            to="/history"
            className="flex w-fit items-center gap-1.5 rounded-sm text-sm font-semibold text-muted transition-colors hover:text-fg"
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            History
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete workout"
            title="Delete workout"
            className="text-muted hover:text-danger-ink"
            onClick={() => setDeleting(true)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
        <MetaLine items={[relativeDay(workout.created), ...requestMeta(workout.request)]} />
        <h1 ref={titleRef} tabIndex={-1} className="display text-5xl outline-none focus-visible:ring-0 focus-visible:ring-offset-0 sm:text-6xl">
          {version.title}
        </h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-muted">{version.summary}</p>

        <div className="flex flex-wrap items-center gap-2">
          {done ? (
            <span className="inline-flex h-11 items-center gap-2 rounded-full bg-accent/15 px-4 text-sm font-semibold text-accent-ink">
              <CircleCheck aria-hidden="true" className="size-4" />
              Done
            </span>
          ) : (
            <Button onClick={() => setLogging(true)}>
              <Check aria-hidden="true" />
              Log workout
            </Button>
          )}
          {workout.versions.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="version" className="sr-only">
                Version
              </label>
              <Select
                id="version"
                value={workout.selected_version}
                disabled={update.isPending || adjust.isPending}
                onChange={(event) => selectVersion(Number(event.target.value))}
                className="h-11 w-auto max-w-[15rem] rounded-full pl-4 text-sm font-semibold"
              >
                {[...workout.versions].reverse().map((option) => (
                  <option key={option.index} value={option.index}>
                    v{option.index + 1} · {option.change_request ?? "Original"}
                  </option>
                ))}
              </Select>
              {!before && parent && (
                <Button variant="secondary" onClick={() => setComparing(true)}>
                  <GitCompareArrows aria-hidden="true" />
                  Compare
                </Button>
              )}
            </div>
          )}
        </div>
        {updateError && !logging && !before && (
          <p role="alert" className="text-sm font-medium text-danger-ink">
            {updateError}
          </p>
        )}
      </div>

      {before ? (
        <CompareView
          before={before}
          after={version}
          pending={update.isPending}
          error={updateError}
          onKeep={keepNew}
          onRevert={() => revert(before.index)}
        />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
          <div className="grid gap-4">
            {adjust.isPending ? (
              <CoachWorking status="Rewriting your workout" messages={ADJUSTING} />
            ) : (
              <ExerciseSections exercises={version.exercises} />
            )}
          </div>
          <aside className="grid gap-6 lg:sticky lg:top-[calc(var(--banner-h,0px)+2rem)]">
            {done && (
              <LogSummary
                workout={workout}
                pending={update.isPending}
                onEdit={() => setLogging(true)}
                onUndo={() => saveLog({ completed: false })}
              />
            )}
            <AdjustPanel
              pending={adjust.isPending}
              error={adjust.error?.message ?? null}
              // A mutate() callback, so a rewrite that lands after the user has left doesn't pull them back.
              onSubmit={(text) => adjust.mutate(text, { onSuccess: () => setComparing(true) })}
            />
          </aside>
        </div>
      )}

      <LogDialog
        workout={workout}
        open={logging}
        onOpenChange={(open) => {
          setLogging(open);
          if (!open) update.reset();
        }}
        pending={update.isPending}
        error={logging ? update.error : null}
        onSave={saveLog}
        onCloseAutoFocus={(event) => {
          if (!loggedRef.current) return;
          loggedRef.current = false;
          event.preventDefault();
          focusTitle();
        }}
      />

      <ConfirmDialog
        open={deleting}
        onOpenChange={(open) => {
          setDeleting(open);
          if (!open) remove.reset();
        }}
        title="Delete this workout?"
        description={`“${version.title}” and all its versions will be removed from your history. This can't be undone.`}
        confirmLabel={remove.isPending ? "Deleting…" : "Delete workout"}
        destructive
        pending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}

type LogSummaryProps = { workout: Workout; pending: boolean; onEdit: () => void; onUndo: () => void };

function LogSummary({ workout, pending, onEdit, onUndo }: LogSummaryProps) {
  return (
    <section aria-labelledby="log-title" className="rounded-xl border bg-surface p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div className="grid gap-1">
          <h2 id="log-title" className="eyebrow">
            Your log
          </h2>
          <p className="text-sm text-muted">{relativeDay(workout.completed_at ?? workout.created)}</p>
        </div>
        {workout.rating && <Stars rating={workout.rating} className="mt-0.5 [&_svg]:size-4" />}
      </div>
      <p className="mt-4 flex items-baseline gap-1.5">
        <span className="stat text-5xl">{workout.actual_minutes ?? workout.request.length_minutes}</span>
        <span className="text-sm font-semibold uppercase text-muted">min</span>
      </p>
      {workout.comments && <p className="mt-3 text-sm leading-relaxed">{workout.comments}</p>}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onEdit} disabled={pending}>
          <Pencil aria-hidden="true" />
          Edit log
        </Button>
        <Button variant="ghost" size="sm" onClick={onUndo} disabled={pending}>
          <Undo2 aria-hidden="true" />
          Mark not done
        </Button>
      </div>
    </section>
  );
}
