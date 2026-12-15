import { useMutation } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useConfig } from "@/lib/queries";
import { useDocumentTitle } from "@/lib/useDocumentTitle";
import { GoogleButton } from "./GoogleButton";
import { WorkoutPreview } from "./WorkoutPreview";

const STEPS = [
  { title: "Set the brief", body: "Time, kit and focus." },
  { title: "Get the session", body: "Warm-up to cool-down." },
  { title: "Ask for changes", body: "“No jumping.” “Shorter.”" },
];

function signInMessage(error: Error) {
  if (error instanceof ApiError && error.status === 429) {
    return "Too many demo sign-ins from your network. Try again in a little while.";
  }
  return error.message;
}

export default function SignInPage() {
  useDocumentTitle("Sign in");

  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(var(--fg)/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(var(--fg)/0.05)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(ellipse_80%_70%_at_20%_10%,black,transparent)]" />
        <div className="absolute -right-[10%] top-[8%] size-[42rem] rounded-full bg-accent/[0.13] blur-[140px]" />
        <div className="absolute -right-24 top-0 hidden h-full w-[38%] -skew-x-12 border-l border-accent/20 bg-accent/[0.035] lg:block" />
      </div>

      <header className="relative mx-auto flex max-w-7xl items-center justify-between px-5 py-5 sm:px-10 sm:py-7">
        <Logo size={36} />
        <ThemeToggle />
      </header>

      <main className="relative mx-auto grid max-w-7xl gap-16 px-5 pb-20 pt-4 sm:px-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12 lg:pt-2">
        <section className="min-w-0">
          <p className="eyebrow flex items-center gap-2.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-accent shadow-glow" />
            AI strength coach
          </p>
          <h1 className="display mt-6 pr-3 text-[clamp(5.25rem,22vw,8.5rem)] leading-[0.84]">
            <span className="block">
              <span className="text-accent-ink">L</span>arge
            </span>{" "}
            <span className="block">
              <span className="text-accent-ink">L</span>ifting
            </span>{" "}
            <span className="block">
              <span className="text-accent-ink">M</span>odel
            </span>
          </h1>
          <p className="mt-7 max-w-xl text-xl leading-snug sm:text-2xl">
            An AI coach that writes your next workout, then rewrites it when your knee says no.
          </p>

          <SignInActions />

          <ol className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t pt-6">
            {STEPS.map((step, index) => (
              <li key={step.title} className="grid content-start gap-1.5">
                <span className="stat text-3xl text-accent-ink">{String(index + 1).padStart(2, "0")}</span>
                <span className="text-sm font-semibold">{step.title}</span>
                <span className="text-[13px] leading-snug text-muted">{step.body}</span>
              </li>
            ))}
          </ol>
        </section>

        <WorkoutPreview />
      </main>
    </div>
  );
}

function SignInActions() {
  const config = useConfig();
  const { signInAsGuest, signInWithGoogle } = useAuth();
  const guest = useMutation({ mutationFn: signInAsGuest });
  const google = useMutation({ mutationFn: signInWithGoogle });
  const error = guest.error ?? google.error;

  if (config.isPending) {
    return (
      <div className="mt-10 flex flex-wrap gap-3" role="status" aria-label="Loading sign-in options">
        <Skeleton className="h-14 w-52 rounded-full" />
        <Skeleton className="h-14 w-60 rounded-full" />
      </div>
    );
  }

  if (config.isError) {
    return (
      <div role="alert" className="mt-10 grid max-w-md justify-items-start gap-3">
        <p className="text-[15px] text-muted">Can't reach the server right now.</p>
        <Button variant="secondary" onClick={() => void config.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const { demo_mode, google_client_id } = config.data;

  return (
    <div className="mt-8 grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        {demo_mode && (
          <Button size="lg" onClick={() => guest.mutate()} disabled={guest.isPending} className="group">
            {guest.isPending ? "Warming up…" : "Try the demo"}
            <ArrowRight aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
          </Button>
        )}
        {google_client_id && (
          <GoogleButton clientId={google_client_id} onCredential={(credential) => google.mutate(credential)} />
        )}
      </div>
      {demo_mode && (
        <p className="max-w-md text-sm text-muted">
          The demo signs you in as Alex, a sample athlete with five weeks of training logged. No account needed.
        </p>
      )}
      {!demo_mode && !google_client_id && (
        <p className="max-w-md text-sm text-muted">
          Sign-in isn't set up on this server. Set <code className="text-fg">GOOGLE_CLIENT_ID</code> or{" "}
          <code className="text-fg">DEMO_MODE=true</code> in <code className="text-fg">.env</code>.
        </p>
      )}
      {error && (
        <p role="alert" className="max-w-md text-sm font-medium text-danger-ink">
          {signInMessage(error)}
        </p>
      )}
    </div>
  );
}
