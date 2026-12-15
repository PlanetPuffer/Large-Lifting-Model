import { WandSparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Chip } from "@/components/Chip";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const QUICK = ["No jumping", "Shorter", "Easier", "Harder", "Go easy on my shoulder"];
const MAX = 500;

type AdjustPanelProps = {
  pending: boolean;
  error: string | null;
  onSubmit: (changeRequest: string) => void;
};

export function AdjustPanel({ pending, error, onSubmit }: AdjustPanelProps) {
  const [text, setText] = useState("");
  const trimmed = text.trim();

  function add(quick: string) {
    setText((current) => {
      const base = current.trim().replace(/[,.]$/, "");
      return base ? `${base}, ${quick.charAt(0).toLowerCase()}${quick.slice(1)}` : quick;
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (trimmed) onSubmit(trimmed);
  }

  return (
    <section aria-labelledby="adjust-title" className="rounded-xl border bg-surface p-5 sm:p-6">
      <h2 id="adjust-title" className="display text-2xl">
        Adjust
      </h2>
      <p className="mt-1.5 text-sm text-muted">Tell the coach what to change. You'll see both versions side by side.</p>
      <form onSubmit={submit} className="mt-5 grid gap-3">
        <label htmlFor="change_request" className="sr-only">
          What should change?
        </label>
        <Textarea
          id="change_request"
          rows={3}
          maxLength={MAX}
          placeholder="e.g. Swap the lunges, my knee is sore"
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={pending}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "change_request-error" : undefined}
          className="min-h-20 resize-none"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick changes">
          {QUICK.map((quick) => (
            <Chip key={quick} onClick={() => add(quick)} disabled={pending} className="h-8 px-3 text-xs">
              {quick}
            </Chip>
          ))}
        </div>
        {error && (
          <p id="change_request-error" role="alert" className="text-[13px] font-medium text-danger-ink">
            {error}
          </p>
        )}
        <div className="mt-1 flex items-center justify-between gap-3">
          <span className="text-xs tabular-nums text-muted">
            {text.length}/{MAX}
          </span>
          <Button type="submit" disabled={!trimmed || pending}>
            <WandSparkles aria-hidden="true" />
            {pending ? "Rewriting…" : "Rewrite"}
          </Button>
        </div>
      </form>
    </section>
  );
}
