import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { setSessionExpiredHandler } from "./api";
import { endpoints } from "./endpoints";
import { sessionStore, type Session } from "./session";
import { toast } from "./toast";

type AuthContextValue = {
  session: Session | null;
  signInAsGuest: () => Promise<void>;
  signInWithGoogle: (credential: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const session = useSyncExternalStore(sessionStore.subscribe, sessionStore.get);

  useEffect(() => {
    setSessionExpiredHandler(() =>
      toast({ title: "Your session has ended", description: "Sign in again to carry on." }),
    );
  }, []);

  // Whatever ended the session (sign-out, expiry, another tab), nothing cached may leak into the next one.
  useEffect(() => {
    if (!session) queryClient.clear();
  }, [session, queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      signInAsGuest: async () => sessionStore.set(await endpoints.guestSignIn()),
      signInWithGoogle: async (credential) => sessionStore.set(await endpoints.googleSignIn(credential)),
      signOut: async () => {
        const refresh = sessionStore.get()?.refresh;
        // Blacklisting the refresh token is best effort; the local session ends either way.
        if (refresh) await endpoints.logout(refresh).catch(() => undefined);
        sessionStore.clear();
      },
      deleteAccount: async () => {
        await endpoints.deleteMe();
        sessionStore.clear();
      },
    }),
    [session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
