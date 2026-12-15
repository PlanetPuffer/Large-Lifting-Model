import { api } from "./api";
import { sessionStore } from "./session";
import type { AppConfig, Profile, ProfileUpdate, TokenPair } from "./types";

export const endpoints = {
  config: () => api<AppConfig>("/config/", { auth: false }),
  guestSignIn: () => api<TokenPair>("/auth/guest/", { method: "POST", auth: false }),
  googleSignIn: (credential: string) =>
    api<TokenPair>("/auth/google/", { method: "POST", json: { credential }, auth: false }),
  // Read at send time: if this call refreshes on a 401, the retry must revoke the rotated token.
  logout: () =>
    api<void>("/auth/logout/", { method: "POST", json: () => ({ refresh: sessionStore.get()?.refresh }) }),
  me: () => api<Profile>("/me/"),
  updateMe: (update: ProfileUpdate) => api<Profile>("/me/", { method: "PATCH", json: update }),
  deleteMe: () => api<void>("/me/", { method: "DELETE" }),
};
