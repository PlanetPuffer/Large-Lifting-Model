const SECTIONS = [
  { name: "Warm-up", rows: [{ name: "Band pull-aparts", dose: "2×15" }] },
  {
    name: "Main",
    rows: [
      { name: "Dumbbell floor press", dose: "4×8" },
      { name: "Half-kneeling landmine press", dose: "3×10" },
      { name: "Chest-supported row", dose: "3×12" },
      { name: "Push-up ladder", dose: "3×AMRAP" },
    ],
  },
  { name: "Cool-down", rows: [{ name: "Doorway pec stretch", dose: "2:00" }] },
];

/** A sample of what the coach writes, so the sign-in page shows the product rather than describing it. */
export function WorkoutPreview() {
  return (
    <figure aria-label="An example workout from the coach" className="relative mx-auto w-full max-w-md lg:mr-0">
      <div aria-hidden="true" className="absolute inset-0 hidden translate-x-4 translate-y-4 rotate-3 rounded-xl border bg-surface/60 lg:block" />
      <div className="relative rounded-xl border bg-surface p-6 shadow-pop sm:p-7 lg:-rotate-2">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">
          <span>45 min</span>
          <span aria-hidden="true">/</span>
          <span>Upper body</span>
          <span aria-hidden="true">/</span>
          <span>Dumbbells</span>
        </div>
        <p className="display mt-4 text-[2.75rem]">Upper push builder</p>
        <p className="mt-2 text-sm text-muted">Pressing strength with a shoulder-friendly twist.</p>

        <div className="mt-5 grid gap-4">
          {SECTIONS.map((section) => (
            <div key={section.name}>
              <p className="eyebrow text-[10px]">{section.name}</p>
              <ul className="mt-2 divide-y">
                {section.rows.map((row) => (
                  <li key={row.name} className="flex items-baseline justify-between gap-4 py-2">
                    <span className="text-[15px] font-medium">{row.name}</span>
                    <span className="stat text-2xl">
                      {row.dose.split("×").map((part, index) => (
                        <span key={index}>
                          {index > 0 && <span className="mx-0.5 font-sans text-base font-medium not-italic text-muted">×</span>}
                          {part}
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 flex items-center gap-3 rounded-lg bg-raised p-3">
          <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-fg">
            v2
          </span>
          <span className="text-sm text-muted">
            “No overhead pressing, my shoulder's sore.” <span className="text-fg">Rewritten.</span>
          </span>
        </div>
      </div>
    </figure>
  );
}
