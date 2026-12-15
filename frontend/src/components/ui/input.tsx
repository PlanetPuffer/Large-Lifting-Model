import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export const fieldClasses =
  "w-full rounded-md border bg-raised px-3.5 text-[15px] text-fg transition-colors placeholder:text-muted/70 hover:border-fg/25 focus-visible:border-accent-ink focus-visible:ring-offset-0 disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-danger-ink";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  /** A unit shown inside the right edge, such as "cm". */
  suffix?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, suffix, ...props }, ref) => {
  const input = (
    <input ref={ref} className={cn(fieldClasses, "h-12", suffix && "pr-12", className)} {...props} />
  );
  if (!suffix) return input;
  return (
    <div className="relative">
      {input}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-muted"
      >
        {suffix}
      </span>
    </div>
  );
});
Input.displayName = "Input";
