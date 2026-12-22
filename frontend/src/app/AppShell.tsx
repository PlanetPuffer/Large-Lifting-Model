import { Dumbbell, Flame, History, UserRound, type LucideIcon } from "lucide-react";
import { useRef, type MouseEvent } from "react";
import { NavLink, Outlet, useNavigation } from "react-router-dom";
import { Logo, LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/lib/auth";
import { fullName, initials } from "@/lib/format";
import { useProfile } from "@/lib/queries";
import { cn } from "@/lib/utils";

const NAV: { to: string; label: string; icon: LucideIcon }[] = [
  { to: "/", label: "Today", icon: Flame },
  { to: "/build", label: "Build", icon: Dumbbell },
  { to: "/history", label: "History", icon: History },
  { to: "/profile", label: "Profile", icon: UserRound },
];

export function AppShell() {
  const { session } = useAuth();
  const { data: profile } = useProfile();
  const loading = useNavigation().state === "loading";
  const name = profile ? fullName(profile.first_name, profile.last_name) : "";
  const main = useRef<HTMLElement>(null);

  // Followed natively, the #main hash is a history entry the router restores an old scroll position for.
  function skipToContent(event: MouseEvent) {
    event.preventDefault();
    main.current?.focus({ preventScroll: true });
    main.current?.scrollIntoView();
  }

  return (
    <div className="min-h-dvh md:pl-64">
      <a
        href="#main"
        onClick={skipToContent}
        className="sr-only z-50 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {loading && (
        <div role="progressbar" aria-label="Loading page" className="fixed inset-x-0 top-0 z-50 h-0.5 overflow-hidden">
          <div className="h-full w-2/5 animate-progress bg-accent" />
        </div>
      )}

      <aside className="fixed bottom-0 left-0 top-[var(--banner-h,0px)] z-40 hidden w-64 flex-col border-r bg-surface md:flex">
        <NavLink to="/" aria-label="Large Lifting Model, today" className="m-4 rounded-md p-2">
          <Logo size={36} />
        </NavLink>

        <nav aria-label="Main" className="mt-6 flex-1 px-4">
          <ul className="grid gap-1">
            {NAV.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    cn(
                      "group relative flex h-12 items-center gap-3.5 rounded-md px-4 text-[15px] font-semibold transition-colors",
                      isActive ? "bg-raised text-fg" : "text-muted hover:bg-fg/[0.04] hover:text-fg",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute -left-4 top-2.5 h-7 w-1 rounded-r-full bg-accent transition-opacity",
                          isActive ? "opacity-100" : "opacity-0",
                        )}
                      />
                      <Icon className={cn("size-5", isActive && "text-accent-ink")} aria-hidden="true" />
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3 border-t p-4">
          <NavLink
            to="/profile"
            className="flex min-w-0 flex-1 items-center gap-3 rounded-md p-1 transition-colors hover:bg-fg/[0.04]"
          >
            <span
              aria-hidden="true"
              className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-fg"
            >
              {profile ? initials(profile.first_name, profile.last_name, profile.email) : ""}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{name || profile?.email}</span>
              <span className="block truncate text-xs text-muted">{session?.user.is_guest ? "Demo account" : profile?.email}</span>
            </span>
          </NavLink>
          <ThemeToggle />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-bg/85 px-4 backdrop-blur-md md:hidden">
        <NavLink to="/" aria-label="Large Lifting Model, today" className="flex items-center gap-2.5 rounded-md">
          <LogoMark size={32} />
          <span className="display text-lg">Large Lifting Model</span>
        </NavLink>
        <ThemeToggle />
      </header>

      <main
        ref={main}
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl scroll-mt-16 px-5 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8 outline-none sm:px-8 md:scroll-mt-0 md:px-10 md:pb-16 md:pt-14 lg:px-14"
      >
        <Outlet />
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors",
                    isActive ? "text-fg" : "text-muted hover:text-fg",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "grid h-7 w-12 place-items-center rounded-full transition-colors",
                        isActive && "bg-accent text-accent-fg",
                      )}
                    >
                      <Icon className="size-[18px]" aria-hidden="true" />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
