import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { ExerciseSkeleton } from "./ExerciseSections";

type CoachWorkingProps = { status: string; messages: readonly string[] };

/** What the page shows while the coach writes: rotating status text over skeleton exercise cards. */
export function CoachWorking({ status, messages }: CoachWorkingProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % messages.length), 2200);
    return () => window.clearInterval(timer);
  }, [messages]);

  return (
    <div className="grid gap-4">
      <p role="status" className="sr-only">
        {status}
      </p>
      <div aria-hidden="true" className="flex w-fit items-center gap-3 rounded-full border bg-surface py-2 pl-2 pr-5">
        <span className="relative grid size-8 place-items-center rounded-full bg-accent/15">
          <span className="absolute inset-0 animate-ping rounded-full bg-accent/20 motion-reduce:animate-none" />
          <Sparkles className="size-4 text-accent-ink" />
        </span>
        <span key={index} className="text-sm font-medium animate-in fade-in-0 slide-in-from-bottom-1 motion-reduce:animate-none">
          {messages[index]}
        </span>
      </div>
      <ExerciseSkeleton />
    </div>
  );
}
