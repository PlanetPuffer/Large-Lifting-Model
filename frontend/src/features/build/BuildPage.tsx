import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { Chip } from "@/components/Chip";
import { Field } from "@/components/Field";
import { MetaLine } from "@/components/MetaLine";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { endpoints } from "@/lib/endpoints";
import { focusFirstField } from "@/lib/focus";
import { EQUIPMENT_ICONS, TYPE_ICONS } from "@/lib/icons";
import { DIFFICULTIES, EQUIPMENT, WORKOUT_TYPES, labelOf } from "@/lib/labels";
import { queryKeys, storeWorkout, useProfile } from "@/lib/queries";
import { requestMeta } from "@/lib/request";
import type { WorkoutRequest } from "@/lib/types";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { CoachWorking } from "@/features/workout/CoachWorking";
import { LENGTH, cleanRequest, defaultRequest, readPrefill, type RequestErrors } from "./request";

const LENGTH_PRESETS = [20, 30, 45, 60, 90];
const FOCUS_AREAS = ["Full body", "Upper body", "Lower body", "Core", "Arms"];
const MORE_FIELDS: (keyof WorkoutRequest)[] = ["include", "exclude", "notes"];
const BUILDING = [
  "Reading your profile…",
  "Picking exercises for your kit…",
  "Balancing sets, reps and rest…",
  "Writing coaching cues…",
  "Checking the timing…",
] as const;

export default function BuildPage() {
  useDocumentTitle("Build");
  const { data: profile } = useProfile();
  const location = useLocation();
  const navigate = useNavigate();
  const [prefill] = useState(() => readPrefill((location.state as { request?: unknown } | null)?.request));
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<WorkoutRequest>(() => ({ ...defaultRequest(profile), ...prefill }));
  const [errors, setErrors] = useState<RequestErrors>({});
  const [showMore, setShowMore] = useState(() => MORE_FIELDS.some((field) => Boolean(prefill?.[field])));
  const formRef = useRef<HTMLFormElement>(null);
  const failureRef = useRef<HTMLDivElement>(null);

  // The prefill is read once; clearing it from history means back and forward land on a plain form.
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const build = useMutation({
    mutationFn: endpoints.createWorkout,
    onSuccess: (workout) => {
      storeWorkout(queryClient, workout);
      void queryClient.invalidateQueries({ queryKey: queryKeys.recommendation });
    },
    onError: (error) => {
      const fields = (error instanceof ApiError ? error.fields : {}) as RequestErrors;
      setErrors(fields);
      if (MORE_FIELDS.some((field) => fields[field])) setShowMore(true);
    },
  });

  // The form remounts once the generating view goes away, so focus the problem after that render.
  const { error } = build;
  useEffect(() => {
    if (!error) return;
    const fields = Object.keys(error instanceof ApiError ? error.fields : {});
    if (fields.length > 0) focusFirstField(formRef.current, fields);
    else failureRef.current?.focus();
  }, [error]);

  function submit(event?: FormEvent) {
    event?.preventDefault();
    window.scrollTo({ top: 0 });
    // Opening the new workout is a mutate() callback so it is skipped if the user has moved on;
    // the workout is still saved and shows up in Today and History.
    build.mutate(cleanRequest(draft), { onSuccess: (workout) => navigate(`/workouts/${workout.id}`) });
  }

  function change(patch: Partial<WorkoutRequest>) {
    setDraft((previous) => ({ ...previous, ...patch }));
    setErrors((previous) => {
      const next = { ...previous };
      for (const key of Object.keys(patch)) delete next[key as keyof WorkoutRequest];
      return next;
    });
  }

  if (build.isPending) {
    return (
      <div className="grid gap-10">
        <PageHeader eyebrow="New workout" title="Building your workout" />
        <MetaLine items={requestMeta(draft)} className="-mt-6" />
        <CoachWorking status="Building your workout" messages={BUILDING} />
      </div>
    );
  }

  const fieldErrors = error instanceof ApiError && Object.keys(error.fields).length > 0;

  return (
    <div className="grid gap-10">
      <PageHeader
        eyebrow="New workout"
        title="Build"
        description="Pick the session you're after. The coach writes it from warm-up to cool-down, around your profile and injuries."
      />

      <form ref={formRef} onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        <div className="grid gap-6">
          {prefill && (
            <p className="flex items-center gap-2.5 rounded-lg border border-accent-ink/40 bg-accent/10 px-4 py-3 text-sm">
              <Sparkles aria-hidden="true" className="size-4 shrink-0 text-accent-ink" />
              Filled in from today's pick. Change anything you like.
            </p>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Session</CardTitle>
              <CardDescription>The kind of training, how hard, and how long.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-8">
              <ChoiceGroup
                name="workout_type"
                legend="Type"
                layout="tiles"
                className="flex flex-wrap [&>label]:grow"
                options={WORKOUT_TYPES.map((type) => ({ ...type, icon: TYPE_ICONS[type.value] }))}
                value={draft.workout_type}
                onChange={(workout_type) => change({ workout_type })}
                error={errors.workout_type}
              />
              <ChoiceGroup
                name="difficulty"
                legend="Difficulty"
                layout="segmented"
                options={DIFFICULTIES}
                value={draft.difficulty}
                onChange={(difficulty) => change({ difficulty })}
                error={errors.difficulty}
              />
              <LengthField
                value={draft.length_minutes}
                onChange={(length_minutes) => change({ length_minutes })}
                error={errors.length_minutes}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Setup</CardTitle>
              <CardDescription>What you have to work with, and where to focus.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-8">
              <ChoiceGroup
                name="equipment"
                legend="Equipment"
                className="grid-cols-2 sm:grid-cols-2"
                options={EQUIPMENT.map((option) => ({ ...option, icon: EQUIPMENT_ICONS[option.value] }))}
                value={draft.equipment}
                onChange={(equipment) => change({ equipment })}
                error={errors.equipment}
              />
              <Field id="target_area" label="Focus" optional error={errors.target_area}>
                {(props) => (
                  <div className="grid gap-3">
                    <Input
                      {...props}
                      maxLength={100}
                      placeholder="Anything, or name an area"
                      value={draft.target_area}
                      onChange={(event) => change({ target_area: event.target.value })}
                    />
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Focus suggestions">
                      {FOCUS_AREAS.map((area) => {
                        const pressed = draft.target_area.trim().toLowerCase() === area.toLowerCase();
                        return (
                          <Chip key={area} pressed={pressed} onClick={() => change({ target_area: pressed ? "" : area })}>
                            {area}
                          </Chip>
                        );
                      })}
                    </div>
                  </div>
                )}
              </Field>
            </CardContent>
          </Card>

          <Card>
            <button
              type="button"
              aria-expanded={showMore}
              aria-controls="more-options"
              onClick={() => setShowMore((open) => !open)}
              className="flex w-full items-center justify-between gap-4 rounded-xl px-6 py-6 text-left sm:px-8"
            >
              <span className="grid gap-1">
                <span className="display text-2xl">More options</span>
                <span className="text-sm text-muted">Exercises to include or skip, and anything else the coach should know.</span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={`size-5 shrink-0 text-muted transition-transform ${showMore ? "rotate-180" : ""}`}
              />
            </button>
            {showMore && (
              <CardContent id="more-options" className="grid gap-6 pt-0">
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field id="include" label="Include" optional error={errors.include}>
                    {(props) => (
                      <Input
                        {...props}
                        maxLength={500}
                        placeholder="e.g. deadlifts, farmer carries"
                        value={draft.include}
                        onChange={(event) => change({ include: event.target.value })}
                      />
                    )}
                  </Field>
                  <Field id="exclude" label="Skip" optional error={errors.exclude}>
                    {(props) => (
                      <Input
                        {...props}
                        maxLength={500}
                        placeholder="e.g. burpees, anything overhead"
                        value={draft.exclude}
                        onChange={(event) => change({ exclude: event.target.value })}
                      />
                    )}
                  </Field>
                </div>
                <Field id="notes" label="Notes for the coach" optional error={errors.notes}>
                  {(props) => (
                    <Textarea
                      {...props}
                      maxLength={500}
                      placeholder="e.g. Short on sleep, keep it crisp"
                      value={draft.notes}
                      onChange={(event) => change({ notes: event.target.value })}
                    />
                  )}
                </Field>
              </CardContent>
            )}
          </Card>
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-[calc(var(--banner-h,0px)+2rem)]">
          <Card className="relative overflow-hidden p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-accent/15 blur-3xl"
            />
            <div className="relative grid gap-5">
              <p className="eyebrow">Your session</p>
              <div>
                <p className="flex items-baseline gap-1.5">
                  <span className="stat text-6xl">{draft.length_minutes}</span>
                  <span className="text-sm font-semibold uppercase text-muted">min</span>
                </p>
                <p className="display mt-2 text-3xl">{labelOf(WORKOUT_TYPES, draft.workout_type)}</p>
              </div>
              <dl className="grid gap-2 border-t pt-4 text-sm">
                <SummaryRow label="Difficulty" value={labelOf(DIFFICULTIES, draft.difficulty)} />
                <SummaryRow label="Equipment" value={labelOf(EQUIPMENT, draft.equipment)} />
                <SummaryRow label="Focus" value={draft.target_area.trim() || "Anything"} />
              </dl>
              <Button type="submit" size="lg" className="w-full">
                <Sparkles aria-hidden="true" />
                Build workout
              </Button>
            </div>
          </Card>

          {error && (
            <div
              ref={failureRef}
              tabIndex={-1}
              role="alert"
              className="grid justify-items-start gap-3 rounded-lg border border-danger-ink/40 bg-danger/10 p-4 outline-none"
            >
              <p className="text-sm font-semibold">{fieldErrors ? "Check the form" : "Couldn't build that one"}</p>
              <p className="text-sm text-muted">{error.message}</p>
              {!fieldErrors && (
                <Button variant="secondary" size="sm" onClick={() => submit()}>
                  Try again
                </Button>
              )}
            </div>
          )}
        </aside>
      </form>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate text-right font-semibold capitalize">{value}</dd>
    </div>
  );
}

type LengthFieldProps = { value: number; onChange: (value: number) => void; error?: string };

function LengthField({ value, onChange, error }: LengthFieldProps) {
  const fill = ((value - LENGTH.min) / (LENGTH.max - LENGTH.min)) * 100;
  return (
    <div className="grid gap-4">
      <div className="flex items-end justify-between gap-4">
        <label htmlFor="length_minutes" className="text-[13px] font-semibold">
          Length
        </label>
        <p aria-hidden="true" className="flex items-baseline gap-1.5">
          <span className="stat text-3xl">{value}</span>
          <span className="text-xs font-semibold uppercase text-muted">min</span>
        </p>
      </div>
      <input
        id="length_minutes"
        type="range"
        min={LENGTH.min}
        max={LENGTH.max}
        step={LENGTH.step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={`${value} minutes`}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "length_minutes-error" : undefined}
        className="range"
        style={{ "--fill": `${fill}%` } as CSSProperties}
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Length presets">
        {LENGTH_PRESETS.map((minutes) => (
          <Chip key={minutes} pressed={value === minutes} onClick={() => onChange(minutes)}>
            {minutes} min
          </Chip>
        ))}
      </div>
      {error && (
        <p id="length_minutes-error" role="alert" className="text-[13px] font-medium text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
