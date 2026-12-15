import type { LucideIcon } from "lucide-react";
import { Card } from "@/components/ui/card";

type ComingNextProps = {
  icon: LucideIcon;
  title: string;
  description: string;
};

export function ComingNext({ icon: Icon, title, description }: ComingNextProps) {
  return (
    <Card className="relative overflow-hidden px-6 py-14 text-center sm:px-10 sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgb(var(--accent)/0.12),transparent_60%)]"
      />
      <div className="relative mx-auto grid max-w-md justify-items-center gap-4">
        <span className="grid size-14 place-items-center rounded-full bg-accent/15 text-accent-ink">
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <p className="eyebrow">Coming next</p>
        <h2 className="display text-3xl">{title}</h2>
        <p className="text-[15px] leading-relaxed text-muted">{description}</p>
      </div>
    </Card>
  );
}
