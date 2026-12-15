import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type Choice<T extends string> = {
  value: T;
  label: string;
  description?: string;
  icon?: ReactNode;
};

type ChoiceGroupProps<T extends string> = {
  name: string;
  legend: string;
  options: Choice<T>[];
  value: T | "";
  onChange: (value: T) => void;
  error?: string;
  /** "cards" for a few rich options, "tiles" for a grid of short ones, "segmented" for an inline row. */
  layout?: "cards" | "tiles" | "segmented";
  optional?: boolean;
  /** Overrides for the options container, such as a different column count. */
  className?: string;
};

/** A radio group drawn as selectable cards. Native radios keep keyboard and screen reader behaviour. */
export function ChoiceGroup<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
  layout = "cards",
  optional = false,
  className,
}: ChoiceGroupProps<T>) {
  const errorId = `${name}-error`;
  return (
    <fieldset className="grid gap-2" aria-describedby={error ? errorId : undefined}>
      <legend className="mb-2 text-[13px] font-semibold">
        {legend}
        {optional && <span className="ml-1.5 font-normal text-muted">optional</span>}
      </legend>
      <div
        className={cn(
          layout === "cards" && "grid gap-2 sm:grid-cols-3",
          layout === "tiles" && "grid grid-cols-2 gap-2 sm:grid-cols-4",
          layout === "segmented" && "flex flex-wrap gap-2",
          className,
        )}
      >
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={cn(
                "group relative flex cursor-pointer select-none rounded-lg border bg-raised transition-[border-color,background-color] hover:border-fg/30 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-bg",
                checked && "border-accent-ink bg-accent/10 shadow-[inset_0_0_0_1px_rgb(var(--accent-ink))] hover:border-accent-ink",
                error && !value && "border-danger-ink/60",
                layout === "cards" && "flex-col gap-1.5 p-4",
                layout === "tiles" && "items-center gap-2.5 px-4 py-3.5",
                layout === "segmented" && "h-11 items-center rounded-full px-5",
              )}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                aria-invalid={Boolean(error)}
                className="sr-only"
              />
              {option.icon && (
                <span aria-hidden="true" className={cn("text-muted [&_svg]:size-5", checked && "text-accent-ink")}>
                  {option.icon}
                </span>
              )}
              <span className={cn("text-sm font-semibold", layout === "cards" && "text-base")}>{option.label}</span>
              {option.description && <span className="text-[13px] leading-snug text-muted">{option.description}</span>}
            </label>
          );
        })}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-[13px] font-medium text-danger-ink">
          {error}
        </p>
      )}
    </fieldset>
  );
}
