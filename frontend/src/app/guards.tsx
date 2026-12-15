import { Navigate, Outlet, useLocation, type Location } from "react-router-dom";
import { Splash } from "@/components/Splash";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useProfile } from "@/lib/queries";

/** Signed-in routes. Sends anyone who hasn't finished onboarding there first. */
export function RequireSession() {
  const { session, signOut } = useAuth();
  const location = useLocation();
  const profile = useProfile({ enabled: Boolean(session) });

  if (!session) return <Navigate to="/sign-in" replace state={{ from: location }} />;
  if (!profile.data) {
    if (!profile.isError) return <Splash />;
    return (
      <div role="alert" className="grid min-h-dvh place-items-center px-6">
        <div className="grid max-w-sm justify-items-center gap-4 text-center">
          <h1 className="display text-4xl">Can't load your profile</h1>
          <p className="text-[15px] text-muted">{profile.error.message}</p>
          <div className="mt-2 flex gap-2">
            <Button variant="secondary" onClick={() => void signOut()}>
              Sign out
            </Button>
            <Button onClick={() => void profile.refetch()}>Try again</Button>
          </div>
        </div>
      </div>
    );
  }

  const onboarding = location.pathname === "/onboarding";
  if (!profile.data.onboarded && !onboarding) return <Navigate to="/onboarding" replace />;
  if (profile.data.onboarded && onboarding) return <Navigate to="/" replace />;
  return <Outlet />;
}

export function RequireSignedOut() {
  const { session } = useAuth();
  const from = (useLocation().state as { from?: Location } | null)?.from;
  if (session) return <Navigate to={from ? `${from.pathname}${from.search}` : "/"} replace />;
  return <Outlet />;
}
