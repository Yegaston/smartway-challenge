"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Slot, SlotStatus, SlotsQuery } from "@shared/types";
import { apiRequest } from "./client";

export const slotsQueryKey = ["slots"] as const;

export function slotsListKey(filters: SlotsQuery = {}) {
  return [...slotsQueryKey, filters] as const;
}

export function useSlots(filters: SlotsQuery = {}) {
  return useQuery({
    queryKey: slotsListKey(filters),
    queryFn: () =>
      apiRequest<Slot[]>("/slots", {
        query: {
          from: filters.from,
          to: filters.to,
          status: filters.status,
          professionalId: filters.professionalId,
          patient: filters.patient,
        },
      }),
  });
}

export function useCancelSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (slotId: string) =>
      apiRequest<Slot>(`/slots/${slotId}/cancel`, { method: "PATCH" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: slotsQueryKey });
    },
  });
}

export function isTerminalStatus(status: SlotStatus): boolean {
  return status === "done" || status === "missing" || status === "cancelled";
}
