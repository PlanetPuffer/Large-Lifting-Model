import { ArrowUpRight, RotateCcw } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { buttonVariants } from "@/components/ui/button";
import { sessionStore } from "@/lib/session";
import { cn } from "@/lib/utils";

const REPO = "https://github.com/PlanetPuffer/Large-Lifting-Model";

async function reset() {
  (await import("./transport")).resetPreview();
  sessionStore.clear();
  window.location.assign(import.meta.env.BASE_URL);
}

/** Says what the preview is. Publishes its height as --banner-h so the fixed sidebar and sticky panels sit below it. */
export function PreviewBanner() {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const banner = ref.current!;
    const observer = new ResizeObserver(() => root.style.setProperty("--banner-h", `${banner.offsetHeight}px`));
    observer.observe(banner);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--banner-h");
    };
  }, []);

  const action = cn(buttonVariants({ variant: "ghost", size: "sm" }), "h-8 px-3 text-muted hover:text-fg");

  return (
    <div
      ref={ref}
      role="region"
      aria-label="About this preview"
      className="relative z-40 border-b bg-surface/90 backdrop-blur-md md:sticky md:top-0"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-5">
        <p className="flex min-w-0 items-start gap-2.5 py-1 text-[13px] leading-snug sm:items-center">
          <span aria-hidden="true" className="mt-1.5 size-2 shrink-0 rounded-full bg-accent shadow-glow sm:mt-0" />
          <span>
            <span className="font-semibold">Preview:</span>{" "}
            <span className="text-muted">runs in your browser on sample data. Changes reset when you close the tab.</span>
          </span>
        </p>
        <div className="-mx-3 flex items-center gap-1 sm:mx-0">
          <button type="button" className={action} onClick={() => void reset()}>
            <RotateCcw aria-hidden="true" />
            Reset
          </button>
          <a className={action} href={REPO} target="_blank" rel="noreferrer">
            GitHub
            <ArrowUpRight aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </div>
      </div>
    </div>
  );
}
