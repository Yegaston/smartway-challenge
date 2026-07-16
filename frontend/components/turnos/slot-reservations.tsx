"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import type { Slot } from "@shared/types";
import { Button } from "@/components/ui/button";
import { useCancelReservation } from "@/lib/api/use-reservations";
import { ApiError } from "@/lib/api/client";
import { toast } from "sonner";

export function SlotReservations({ slot }: { slot: Slot }) {
  const [expanded, setExpanded] = useState(false);
  const cancelReservation = useCancelReservation();

  const total = slot.reservations.length;
  const visibleCount = expanded ? total : 0;

  const handleCancel = (reservationId: string, patientName: string) => {
    cancelReservation.mutate(reservationId, {
      onSuccess: () => {
        toast.success(`Reserva de ${patientName} cancelada`);
      },
      onError: (err) => {
        const msg =
          err instanceof ApiError
            ? err.message
            : "No se pudo cancelar la reserva";
        toast.error(msg);
      },
    });
  };

  if (total === 0) {
    return (
      <p className="text-sm text-muted-foreground">Sin reservas todavía.</p>
    );
  }

  return (
    <div className="rounded-md border bg-muted/30 p-3 text-sm">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between text-left font-medium"
        data-testid="toggle-reservations"
      >
        <span>
          {total === 1
            ? "1 reserva"
            : `${total} reservas`}
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4" />
        ) : (
          <ChevronDown className="h-4 w-4" />
        )}
      </button>
      {expanded && (
        <ul className="mt-2 space-y-2">
          {slot.reservations.slice(0, visibleCount).map((r) => {
            const isActive = r.status === "active";
            return (
              <li
                key={r.id}
                className="flex flex-col gap-1 rounded-md border bg-background p-2 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{r.patientName}</p>
                  <p className="text-xs text-muted-foreground">
                    {r.patientEmail} · {r.patientPhone}
                  </p>
                  {!isActive && (
                    <p className="text-xs text-muted-foreground">
                      (cancelada)
                    </p>
                  )}
                </div>
                {isActive && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleCancel(r.id, r.patientName)}
                    disabled={cancelReservation.isPending}
                    data-testid="cancelar-reserva-button"
                  >
                    <X className="h-4 w-4" />
                    Cancelar reserva
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
