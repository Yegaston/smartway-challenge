"use client";

import { useQuery } from "@tanstack/react-query";
import type { Professional } from "@shared/types";
import { apiRequest } from "./client";

export const professionalsQueryKey = ["professionals"] as const;

export function useProfessionals() {
  return useQuery({
    queryKey: professionalsQueryKey,
    queryFn: () => apiRequest<Professional[]>("/professionals"),
    staleTime: 5 * 60 * 1000,
  });
}
