import { api } from "./api";
import type { AppConfig, Profile, ProfileUpdate, TokenPair } from "./types";

export const endpoints = {
  config: () => api<AppConfig>("/config/", { auth: false }),
  guestSignIn: () => api<TokenPair>("/auth/guest/", { method: "POST", auth: false }),
  googleSignIn: (credential: string) =>
    api<TokenPair>("/auth/google/", { method: "POST", json: { credential }, auth: false }),
  logout: (refresh: string) => api<void>("/auth/logout/", { method: "POST", json: { refresh } }),
  me: () => api<Profile>("/me/"),
  updateMe: (update: ProfileUpdate) => api<Profile>("/me/", { method: "PATCH", json: update }),
  deleteMe: () => api<void>("/me/", { method: "DELETE" }),
};
