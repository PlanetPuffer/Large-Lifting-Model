import { useMutation, useQueryClient } from "@tanstack/react-query";
import { LogOut, Trash2 } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { Stat } from "@/components/Stat";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import { focusFirstField } from "@/lib/focus";
import { useAuth } from "@/lib/auth";
import { endpoints } from "@/lib/endpoints";
import { ageFrom, fullName, initials } from "@/lib/format";
import { EXPERIENCE, labelOf } from "@/lib/labels";
import { queryKeys, useProfile } from "@/lib/queries";
import { toast } from "@/lib/toast";
import type { Profile } from "@/lib/types";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { AboutFields, GoalsFields, TrainingFields } from "./ProfileFields";
import { requiredErrors, toDraft, toUpdate, type DraftErrors, type ProfileDraft } from "./profileForm";

const SECTIONS = [
  { title: "About you", description: "Used to pitch volume and intensity.", Fields: AboutFields },
  { title: "Training", description: "Your level and the training you enjoy most.", Fields: TrainingFields },
  { title: "Goals and injuries", description: "The coach reads these before every session.", Fields: GoalsFields },
];

export default function ProfilePage() {
  useDocumentTitle("Profile");
  const { data: profile } = useProfile();
  // The session guard only renders this page once the profile has loaded.
  return profile ? <ProfileForm profile={profile} /> : null;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const { session, signOut, deleteAccount } = useAuth();
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const saved = toDraft(profile);
  const dirty = (Object.keys(draft) as (keyof ProfileDraft)[]).some((key) => draft[key] !== saved[key]);

  const save = useMutation({
    mutationFn: endpoints.updateMe,
    onSuccess: (updated) => {
      queryClient.setQueryData(queryKeys.me, updated);
      setDraft(toDraft(updated));
      toast({ title: "Profile saved" });
    },
    onError: (error) => {
      const fields = error instanceof ApiError ? error.fields : {};
      setErrors(fields as DraftErrors);
      setFormError(error.message);
      focusFirstField(formRef.current, Object.keys(fields));
    },
  });

  const remove = useMutation({ mutationFn: deleteAccount });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const missing = requiredErrors(draft);
    setErrors(missing);
    if (Object.keys(missing).length > 0) return focusFirstField(formRef.current, Object.keys(missing));
    save.mutate(toUpdate(draft));
  }

  function onChange(patch: Partial<ProfileDraft>) {
    setDraft((previous) => ({ ...previous, ...patch }));
    setErrors((previous) => {
      const next = { ...previous };
      for (const key of Object.keys(patch)) delete next[key as keyof ProfileDraft];
      return next;
    });
  }

  function discard() {
    setDraft(saved);
    setErrors({});
    setFormError(null);
  }

  const name = fullName(profile.first_name, profile.last_name);

  return (
    <div className="grid gap-10">
      <PageHeader eyebrow="Profile" title="Your profile" />

      <Card className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/15 blur-3xl"
        />
        <div className="relative grid gap-8 p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
          <div className="flex items-center gap-5">
            <span
              aria-hidden="true"
              className="stat grid size-20 shrink-0 place-items-center rounded-full bg-accent text-3xl text-accent-fg"
            >
              {initials(profile.first_name, profile.last_name, profile.email)}
            </span>
            <div className="min-w-0">
              <p className="display truncate text-4xl">{name || "Athlete"}</p>
              <p className="mt-1.5 truncate text-sm text-muted">
                {session?.user.is_guest ? "Demo account" : profile.email}
                {profile.experience && ` · ${labelOf(EXPERIENCE, profile.experience)}`}
              </p>
            </div>
          </div>
          <dl className="grid grid-cols-3 gap-6 sm:gap-10">
            <Stat label="Age" value={ageFrom(profile.date_of_birth)} unit="yrs" />
            <Stat label="Height" value={profile.height_cm} unit="cm" />
            <Stat label="Weight" value={profile.weight_kg} unit="kg" />
          </dl>
        </div>
      </Card>

      <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-6">
        {SECTIONS.map(({ title, description, Fields }) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Fields draft={draft} errors={errors} onChange={onChange} />
            </CardContent>
          </Card>
        ))}

        {(dirty || formError) && (
          <div className="sticky bottom-[calc(5rem+env(safe-area-inset-bottom))] z-20 flex items-center gap-2 rounded-full border bg-surface/90 py-2 pl-5 pr-2 shadow-pop backdrop-blur-md animate-in fade-in-0 slide-in-from-bottom-2 md:bottom-6">
            {formError ? (
              <p role="alert" className="mr-auto min-w-0 truncate text-sm font-medium text-danger-ink">
                {formError}
              </p>
            ) : (
              <p className="mr-auto min-w-0 truncate text-sm text-muted">Unsaved changes</p>
            )}
            <Button variant="ghost" size="sm" disabled={save.isPending} onClick={discard}>
              Discard
            </Button>
            <Button type="submit" size="sm" disabled={!dirty || save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        )}
      </form>

      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>
            {session?.user.is_guest
              ? "You're using a demo account. Delete it when you're done, or just sign out."
              : `Signed in with Google as ${profile.email}.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void signOut()}>
            <LogOut aria-hidden="true" />
            Sign out
          </Button>
          <Button variant="outline" className="text-danger-ink hover:border-danger-ink/50" onClick={() => setConfirmingDelete(true)}>
            <Trash2 aria-hidden="true" />
            Delete account
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmingDelete}
        onOpenChange={(open) => {
          setConfirmingDelete(open);
          if (!open) remove.reset();
        }}
        title="Delete your account?"
        description="This permanently deletes your profile and every workout you've saved. It can't be undone."
        confirmLabel={remove.isPending ? "Deleting…" : "Delete account"}
        destructive
        pending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate()}
      />
    </div>
  );
}
