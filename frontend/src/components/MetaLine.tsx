import { Fragment } from "react";
import { cn } from "@/lib/utils";

/** "45 min / Strength / Full gym", in the small caps line that heads workout cards. */
export function MetaLine({ items, className }: { items: (string | null | false | undefined)[]; className?: string }) {
  const shown = items.filter(Boolean) as string[];
  return (
    <p className={cn("flex flex-wrap gap-x-2.5 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted", className)}>
      {shown.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && <span aria-hidden="true">/</span>}
          <span>{item}</span>
        </Fragment>
      ))}
    </p>
  );
}
