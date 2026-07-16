"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  CreateReservationPayload,
  Reservation,
  Slot,
} from "@shared/types";
import { apiRequest } from "./client";
import { slotsQueryKey } from "./use-slots";

export function useCreateReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      slotId,
      payload,
    }: {
      slotId: string;
      payload: CreateReservationPayload;
    }) =>
      apiRequest<Reservation>(`/slots/${slotId}/reservations`, {
        method: "POST",
        body: payload,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: slotsQueryKey });
    },
  });
}

export function useCancelReservation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reservationId: string) =>
      apiRequest<Slot>(`/reservations/${reservationId}/cancel`, {
        method: "PATCH",
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: slotsQueryKey });
    },
  });
}
