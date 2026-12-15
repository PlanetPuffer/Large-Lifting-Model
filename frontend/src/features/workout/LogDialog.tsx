import { Star } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import type { Workout, WorkoutUpdate } from "@/lib/types";
import { cn } from "@/lib/utils";

type LogDialogProps = {
  workout: Workout;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pending: boolean;
  error: Error | null;
  onSave: (update: WorkoutUpdate) => void;
  onCloseAutoFocus?: (event: Event) => void;
};

export function LogDialog({ workout, open, onOpenChange, pending, error, onSave, onCloseAutoFocus }: LogDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" onCloseAutoFocus={onCloseAutoFocus}>
        {/* Remounting per opening starts the form from the saved log each time. */}
        {open && <LogForm workout={workout} pending={pending} error={error} onSave={onSave} onCancel={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

type LogFormProps = Omit<LogDialogProps, "open" | "onOpenChange" | "onCloseAutoFocus"> & { onCancel: () => void };

function LogForm({ workout, pending, error, onSave, onCancel }: LogFormProps) {
  const [rating, setRating] = useState<number | null>(workout.rating);
  const [minutes, setMinutes] = useState(String(workout.actual_minutes ?? workout.request.length_minutes));
  const [comments, setComments] = useState(workout.comments);
  const [minutesError, setMinutesError] = useState<string | null>(null);
  const fields = error instanceof ApiError ? error.fields : {};
  const editing = workout.completed_at !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const value = minutes.trim() === "" ? null : Number(minutes);
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 600)) {
      setMinutesError("Enter whole minutes, from 1 to 600.");
      return;
    }
    setMinutesError(null);
    onSave({ completed: true, rating, actual_minutes: value, comments: comments.trim() });
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6">
      <DialogHeader>
        <DialogTitle>{editing ? "Edit your log" : "Log workout"}</DialogTitle>
        <DialogDescription>How did it go? This feeds tomorrow's pick.</DialogDescription>
      </DialogHeader>

      <RatingInput value={rating} onChange={setRating} error={fields.rating} />

      <Field id="actual_minutes" label="Time taken" error={minutesError ?? fields.actual_minutes}>
        {(props) => (
          <Input
            {...props}
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            suffix="min"
            value={minutes}
            onChange={(event) => setMinutes(event.target.value)}
          />
        )}
      </Field>

      <Field id="comments" label="Notes" optional error={fields.comments}>
        {(props) => (
          <Textarea
            {...props}
            maxLength={2000}
            placeholder="e.g. Felt strong, go heavier on rows next time"
            value={comments}
            onChange={(event) => setComments(event.target.value)}
          />
        )}
      </Field>

      {error && Object.keys(fields).length === 0 && (
        <p role="alert" className="text-sm font-medium text-danger-ink">
          {error.message}
        </p>
      )}

      <DialogFooter>
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save" : "Log workout"}
        </Button>
      </DialogFooter>
    </form>
  );
}

const RATING_WORDS = ["Rough", "Meh", "Solid", "Great", "Crushed it"];

function RatingInput({ value, onChange, error }: { value: number | null; onChange: (value: number | null) => void; error?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const firstStar = useRef<HTMLInputElement>(null);
  const shown = hover ?? value ?? 0;
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-[13px] font-semibold">
        Rating <span className="ml-1.5 font-normal text-muted">optional</span>
      </legend>
      <div className="flex items-center gap-4">
        <div className="flex" onMouseLeave={() => setHover(null)}>
          {[1, 2, 3, 4, 5].map((star) => (
            <label
              key={star}
              onMouseEnter={() => setHover(star)}
              className="cursor-pointer rounded-md p-1 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
            >
              <input
                ref={star === 1 ? firstStar : undefined}
                type="radio"
                name="rating"
                value={star}
                checked={value === star}
                onChange={() => onChange(star)}
                // A second click on the chosen star clears the rating.
                onClick={() => value === star && onChange(null)}
                className="sr-only"
              />
              <span className="sr-only">
                {star} {star === 1 ? "star" : "stars"}
              </span>
              <Star
                aria-hidden="true"
                className={cn(
                  "size-8 transition-colors",
                  star <= shown ? "fill-accent-ink text-accent-ink" : "text-fg/25",
                )}
              />
            </label>
          ))}
        </div>
        <span className="text-sm font-medium text-muted" aria-hidden="true">
          {shown ? RATING_WORDS[shown - 1] : ""}
        </span>
        {value !== null && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto text-muted"
            onClick={() => {
              onChange(null);
              // The button disappears once there's nothing to clear, so keep focus in the rating.
              firstStar.current?.focus();
            }}
          >
            Clear
            <span className="sr-only"> rating</span>
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[13px] font-medium text-danger-ink">
          {error}
        </p>
      )}
    </fieldset>
  );
}
