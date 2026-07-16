"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Settings, UpdateSettingsPayload } from "@shared/types";
import { apiRequest } from "./client";

export const settingsQueryKey = ["settings"] as const;

export function useSettings() {
  return useQuery({
    queryKey: settingsQueryKey,
    queryFn: () => apiRequest<Settings>("/settings"),
    staleTime: 60 * 1000,
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateSettingsPayload) =>
      apiRequest<Settings>("/settings", { method: "PATCH", body: payload }),
    onSuccess: (data) => {
      qc.setQueryData(settingsQueryKey, data);
      qc.invalidateQueries({ queryKey: settingsQueryKey });
    },
  });
}
