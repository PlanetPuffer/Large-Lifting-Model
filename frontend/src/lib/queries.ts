import { useQuery } from "@tanstack/react-query";
import { endpoints } from "./endpoints";

export const queryKeys = {
  config: ["config"] as const,
  me: ["me"] as const,
};

export function useConfig() {
  return useQuery({ queryKey: queryKeys.config, queryFn: endpoints.config, staleTime: Infinity });
}

export function useProfile({ enabled = true } = {}) {
  return useQuery({ queryKey: queryKeys.me, queryFn: endpoints.me, enabled });
}
