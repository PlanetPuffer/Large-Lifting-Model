import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type FormEvent } from "react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { focusFirstField } from "@/lib/focus";
import { useAuth } from "@/lib/auth";
import { endpoints } from "@/lib/endpoints";
import { queryKeys, useProfile } from "@/lib/queries";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { cn } from "@/lib/utils";
import { AboutFields, GoalsFields, TrainingFields, type FieldsProps } from "../profile/ProfileFields";
import { requiredErrors, toDraft, toUpdate, type DraftErrors, type ProfileDraft } from "../profile/profileForm";

const STEPS = [
  {
    title: "About you",
    lede: "The basics, so the coach can pitch the volume right.",
    fields: ["first_name", "last_name", "date_of_birth", "gender", "height_cm", "weight_kg"],
    Fields: AboutFields,
  },
  {
    title: "Your training",
    lede: "How long you've been at it and what you enjoy.",
    fields: ["experience", "favourite_type"],
    Fields: TrainingFields,
  },
  {
    title: "Goals and injuries",
    lede: "What you're working towards, and anything to work around.",
    fields: ["goal", "injuries", "notes"],
    Fields: GoalsFields,
  },
] satisfies { title: string; lede: string; fields: (keyof ProfileDraft)[]; Fields: ComponentType<FieldsProps> }[];

function stepWithError(errors: DraftErrors) {
  const index = STEPS.findIndex((step) => step.fields.some((field) => errors[field]));
  return index === -1 ? null : index;
}

export default function OnboardingPage() {
  useDocumentTitle("Get started");
  const { signOut } = useAuth();
  const queryClient = useQueryClient();
  const { data: profile } = useProfile();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft | null>(() => (profile ? toDraft(profile) : null));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const focusedStep = useRef(step);

  // Moving between steps swaps the whole form, so focus goes to the new step's heading.
  useEffect(() => {
    if (focusedStep.current === step) return;
    focusedStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  const save = useMutation({
    mutationFn: endpoints.updateMe,
    // The guard sees onboarded: true in the cache and moves on to Today.
    onSuccess: (updated) => queryClient.setQueryData(queryKeys.me, updated),
    onError: (error) => {
      const fields = error instanceof ApiError ? (error.fields as DraftErrors) : {};
      setErrors(fields);
      const index = stepWithError(fields);
      if (index !== null) setStep(index);
      setFormError(index === null ? error.message : null);
    },
  });

  if (!draft) return null;
  const current = STEPS[step];
  const last = step === STEPS.length - 1;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (step === 1) {
      const missing = requiredErrors(draft);
      setErrors(missing);
      if (Object.keys(missing).length > 0) return focusFirstField(formRef.current, Object.keys(missing));
    }
    if (!last) return setStep(step + 1);
    setFormError(null);
    save.mutate(toUpdate(draft));
  }

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-40 -top-40 size-[36rem] rounded-full bg-accent/10 blur-3xl"
      />
      <header className="relative mx-auto flex max-w-3xl items-center justify-between px-5 pt-6 sm:px-8">
        <Logo size={34} />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            Sign out
          </Button>
          <ThemeToggle />
        </div>
      </header>

      <main className="relative mx-auto max-w-3xl px-5 pb-16 pt-10 sm:px-8 sm:pt-16">
        <div className="flex items-center gap-4">
          <p className="eyebrow shrink-0">
            Step <span className="tabular-nums text-fg">{step + 1}</span> of {STEPS.length}
          </p>
          <ol className="grid flex-1 grid-cols-3 gap-1.5" aria-hidden="true">
            {STEPS.map((s, index) => (
              <li
                key={s.title}
                className={cn("h-1 rounded-full bg-fg/10 transition-colors", index <= step && "bg-accent")}
              />
            ))}
          </ol>
        </div>

        <h1 ref={headingRef} tabIndex={-1} className="display mt-8 text-6xl outline-none sm:text-7xl">
          {current.title}
        </h1>
        <p className="mt-4 text-[17px] text-muted">{current.lede}</p>

        <form ref={formRef} onSubmit={onSubmit} noValidate className="mt-10 grid gap-10">
          <current.Fields
            draft={draft}
            errors={errors}
            onChange={(patch) => {
              setDraft({ ...draft, ...patch });
              setErrors((previous) => {
                const next = { ...previous };
                for (const key of Object.keys(patch)) delete next[key as keyof ProfileDraft];
                return next;
              });
            }}
          />

          {formError && (
            <p role="alert" className="rounded-md border border-danger-ink/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger-ink">
              {formError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 border-t pt-6">
            {step > 0 ? (
              <Button variant="ghost" onClick={() => setStep(step - 1)}>
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" size="lg" disabled={save.isPending}>
              {last ? (save.isPending ? "Saving…" : "Start training") : "Continue"}
              <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
