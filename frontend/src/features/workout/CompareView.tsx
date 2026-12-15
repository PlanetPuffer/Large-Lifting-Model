import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SECTIONS, labelOf } from "@/lib/labels";
import type { Version } from "@/lib/types";
import { diffVersions, type SectionDiff } from "./diff";
import { SectionCard } from "./ExerciseSections";

type CompareViewProps = {
  before: Version;
  after: Version;
  pending: boolean;
  error: string | null;
  onKeep: () => void;
  onRevert: () => void;
};

const name = (version: Version) => `v${version.index + 1}`;

export function CompareView({ before, after, pending, error, onKeep, onRevert }: CompareViewProps) {
  const { sections, counts } = diffVersions(before, after);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => headingRef.current?.focus(), []);

  const tally = [
    { count: counts.added, label: "new", dot: "bg-accent-ink" },
    { count: counts.removed, label: "removed", dot: "bg-danger-ink" },
    { count: counts.changed, label: "changed", dot: "bg-warn-ink" },
  ];

  return (
    <div className="grid gap-6">
      <section aria-labelledby="compare-title" className="relative overflow-hidden rounded-xl border bg-surface p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-accent/15 blur-3xl"
        />
        <div className="relative grid gap-5">
          <p className="eyebrow flex items-center gap-2">
            <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] tracking-wider text-accent-fg">{name(after)}</span>
            Rewritten from {name(before)}
          </p>
          <h2 id="compare-title" ref={headingRef} tabIndex={-1} className="display text-4xl outline-none focus-visible:ring-0 focus-visible:ring-offset-0 sm:text-5xl">
            “{after.change_request ?? "Original"}”
          </h2>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {tally.map(({ count, label, dot }) => (
              <li key={label} className="flex items-center gap-2">
                <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
                <span className="font-semibold tabular-nums">{count}</span>
                <span className="text-muted">{label}</span>
              </li>
            ))}
          </ul>
          {error && (
            <p role="alert" className="text-sm font-medium text-danger-ink">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button onClick={onKeep} disabled={pending}>
              Keep new
            </Button>
            <Button variant="secondary" onClick={onRevert} disabled={pending}>
              {pending ? "Switching…" : `Go back to ${name(before)}`}
            </Button>
          </div>
        </div>
      </section>

      {/* On phones, open where the news is: removed exercises only appear on the Before side. */}
      <Tabs defaultValue={counts.removed > 0 ? "before" : "after"} className="grid gap-4">
        <TabsList className="w-full md:hidden">
          <TabsTrigger value="before" className="flex-1 justify-center">
            Before · {name(before)}
          </TabsTrigger>
          <TabsTrigger value="after" className="flex-1 justify-center">
            After · {name(after)}
          </TabsTrigger>
        </TabsList>
        <div className="grid gap-6 md:grid-cols-2">
          <Column value="before" label="Before" version={before} sections={sections} />
          <Column value="after" label="After" version={after} sections={sections} />
        </div>
      </Tabs>
    </div>
  );
}

type ColumnProps = { value: "before" | "after"; label: string; version: Version; sections: SectionDiff[] };

function Column({ value, label, version, sections }: ColumnProps) {
  let start = 1;
  return (
    // Both columns stay mounted: tabs pick one on small screens, and from md up both show side by side.
    <TabsContent
      value={value}
      forceMount
      className="grid content-start gap-4 data-[state=inactive]:hidden md:data-[state=inactive]:grid"
    >
      <div className="hidden gap-1 md:grid">
        <p className="eyebrow">
          {label} · {name(version)}
        </p>
        <p className="truncate text-lg font-semibold">{version.title}</p>
      </div>
      {sections.map((section) => {
        const rows = section[value];
        if (rows.length === 0) return null;
        const card = (
          <SectionCard key={section.section} label={labelOf(SECTIONS, section.section) ?? ""} rows={rows} start={start} />
        );
        start += rows.length;
        return card;
      })}
    </TabsContent>
  );
}
