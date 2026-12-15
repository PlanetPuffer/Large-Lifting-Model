import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { routes } from "@/app/router";
import { Toaster } from "@/components/Toaster";
import { AuthProvider } from "@/lib/auth";
import { createQueryClient } from "@/lib/queryClient";
import { sessionStore } from "@/lib/session";
import type { TokenPair } from "@/lib/types";
import { TOKENS } from "./fixtures";

export function signIn(session: TokenPair = TOKENS) {
  sessionStore.set(session);
}

/** Renders the real app routes at `path`, with fetch mocked by the caller. */
export function renderApp(path = "/") {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({
    ...queryClient.getDefaultOptions(),
    queries: { ...queryClient.getDefaultOptions().queries, retry: false },
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { router, user, queryClient };
}
