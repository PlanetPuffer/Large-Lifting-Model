import { BicepsFlexed, Dumbbell, Flower2, HeartPulse, PersonStanding, Repeat, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { ChoiceGroup } from "@/components/ChoiceGroup";
import { Field } from "@/components/Field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EXPERIENCE, GENDERS, WORKOUT_TYPES } from "@/lib/labels";
import type { WorkoutType } from "@/lib/types";
import type { DraftErrors, ProfileDraft } from "./profileForm";

export type FieldsProps = {
  draft: ProfileDraft;
  onChange: (patch: Partial<ProfileDraft>) => void;
  errors: DraftErrors;
};

const TYPE_ICONS: Record<WorkoutType, ReactNode> = {
  strength: <Dumbbell />,
  hypertrophy: <BicepsFlexed />,
  cardio: <HeartPulse />,
  hiit: <Zap />,
  circuit: <Repeat />,
  mobility: <PersonStanding />,
  yoga: <Flower2 />,
};

const today = () => new Date().toLocaleDateString("en-CA");

export function AboutFields({ draft, onChange, errors }: FieldsProps) {
  return (
    <div className="grid gap-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="first_name" label="First name" optional error={errors.first_name}>
          {(props) => (
            <Input
              {...props}
              autoComplete="given-name"
              maxLength={150}
              value={draft.first_name}
              onChange={(e) => onChange({ first_name: e.target.value })}
            />
          )}
        </Field>
        <Field id="last_name" label="Last name" optional error={errors.last_name}>
          {(props) => (
            <Input
              {...props}
              autoComplete="family-name"
              maxLength={150}
              value={draft.last_name}
              onChange={(e) => onChange({ last_name: e.target.value })}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-6 sm:grid-cols-3">
        <Field id="date_of_birth" label="Date of birth" optional error={errors.date_of_birth}>
          {(props) => (
            <Input
              {...props}
              type="date"
              max={today()}
              autoComplete="bday"
              value={draft.date_of_birth}
              onChange={(e) => onChange({ date_of_birth: e.target.value })}
            />
          )}
        </Field>
        <Field id="height_cm" label="Height" optional error={errors.height_cm}>
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="decimal"
              min={50}
              max={300}
              step="0.1"
              suffix="cm"
              value={draft.height_cm}
              onChange={(e) => onChange({ height_cm: e.target.value })}
            />
          )}
        </Field>
        <Field id="weight_kg" label="Weight" optional error={errors.weight_kg}>
          {(props) => (
            <Input
              {...props}
              type="number"
              inputMode="decimal"
              min={20}
              max={500}
              step="0.1"
              suffix="kg"
              value={draft.weight_kg}
              onChange={(e) => onChange({ weight_kg: e.target.value })}
            />
          )}
        </Field>
      </div>
      <ChoiceGroup
        name="gender"
        legend="Gender"
        optional
        layout="segmented"
        options={GENDERS}
        value={draft.gender}
        onChange={(gender) => onChange({ gender })}
        error={errors.gender}
      />
    </div>
  );
}

export function TrainingFields({ draft, onChange, errors }: FieldsProps) {
  return (
    <div className="grid gap-8">
      <ChoiceGroup
        name="experience"
        legend="Experience"
        options={EXPERIENCE}
        value={draft.experience}
        onChange={(experience) => onChange({ experience })}
        error={errors.experience}
      />
      <ChoiceGroup
        name="favourite_type"
        legend="Favourite kind of training"
        layout="tiles"
        options={WORKOUT_TYPES.map((type) => ({ ...type, icon: TYPE_ICONS[type.value] }))}
        value={draft.favourite_type}
        onChange={(favourite_type) => onChange({ favourite_type })}
        error={errors.favourite_type}
      />
    </div>
  );
}

export function GoalsFields({ draft, onChange, errors }: FieldsProps) {
  return (
    <div className="grid gap-6">
      <Field id="goal" label="Main goal" optional error={errors.goal} hint="One line the coach keeps in mind.">
        {(props) => (
          <Input
            {...props}
            maxLength={255}
            placeholder="Squat 1.5× bodyweight by summer"
            value={draft.goal}
            onChange={(e) => onChange({ goal: e.target.value })}
          />
        )}
      </Field>
      <Field
        id="injuries"
        label="Injuries and limits"
        optional
        error={errors.injuries}
        hint="The coach works around these in every session."
      >
        {(props) => (
          <Textarea
            {...props}
            placeholder="Left knee: no deep lunges or jumping"
            value={draft.injuries}
            onChange={(e) => onChange({ injuries: e.target.value })}
          />
        )}
      </Field>
      <Field id="notes" label="Anything else" optional error={errors.notes}>
        {(props) => (
          <Textarea
            {...props}
            placeholder="Training at 6am, so short warm-ups please"
            value={draft.notes}
            onChange={(e) => onChange({ notes: e.target.value })}
          />
        )}
      </Field>
    </div>
  );
}
