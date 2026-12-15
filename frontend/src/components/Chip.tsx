import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type ChipProps = ButtonHTMLAttributes<HTMLButtonElement> & { pressed?: boolean };

/** A small pill button for quick picks. Pass `pressed` when it toggles a value. */
export const Chip = forwardRef<HTMLButtonElement, ChipProps>(({ className, pressed, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={pressed}
    className={cn(
      "inline-flex h-9 select-none items-center gap-1.5 whitespace-nowrap rounded-full border bg-raised px-3.5 text-[13px] font-semibold transition-colors hover:border-fg/30 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-3.5",
      pressed && "border-accent-ink bg-accent/10 text-fg shadow-[inset_0_0_0_1px_rgb(var(--accent-ink))] hover:border-accent-ink",
      className,
    )}
    {...props}
  />
));
Chip.displayName = "Chip";
