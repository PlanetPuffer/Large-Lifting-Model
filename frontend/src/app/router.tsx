import type { ComponentType } from "react";
import { createBrowserRouter, type RouteObject } from "react-router-dom";
import { Splash } from "@/components/Splash";
import { AppShell } from "./AppShell";
import { RequireSession, RequireSignedOut } from "./guards";
import { NotFoundPage } from "./NotFoundPage";
import { Root } from "./Root";
import { RouteErrorPage } from "./RouteErrorPage";

const page = (load: () => Promise<{ default: ComponentType }>): RouteObject => ({
  errorElement: <RouteErrorPage />,
  lazy: () => load().then((module) => ({ Component: module.default })),
});

export const routes: RouteObject[] = [
  {
    element: <Root />,
    hydrateFallbackElement: <Splash />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <RequireSignedOut />,
        children: [{ path: "/sign-in", ...page(() => import("@/features/auth/SignInPage")) }],
      },
      {
        element: <RequireSession />,
        children: [
          { path: "/onboarding", ...page(() => import("@/features/onboarding/OnboardingPage")) },
          {
            element: <AppShell />,
            children: [
              { path: "/", ...page(() => import("@/features/today/TodayPage")) },
              { path: "/build", ...page(() => import("@/features/build/BuildPage")) },
              { path: "/history", ...page(() => import("@/features/history/HistoryPage")) },
              { path: "/workouts/:id", ...page(() => import("@/features/workout/WorkoutPage")) },
              { path: "/profile", ...page(() => import("@/features/profile/ProfilePage")) },
              { path: "*", element: <NotFoundPage /> },
            ],
          },
        ],
      },
    ],
  },
];

export function createRouter() {
  return createBrowserRouter(routes, { basename: import.meta.env.BASE_URL });
}
