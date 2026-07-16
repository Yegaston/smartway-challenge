"use client";

import { useMemo, useState } from "react";
import { format, isSameDay, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import { CalendarOff, Inbox } from "lucide-react";
import type { Slot } from "@shared/types";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";
import { SlotReservations } from "@/components/turnos/slot-reservations";
import { ReservationModal } from "@/components/turnos/reservation-modal";
import { ConfirmDialog } from "@/components/turnos/confirm-dialog";
import { useCancelSlot } from "@/lib/api/use-slots";
import { ApiError } from "@/lib/api/client";
import { toast } from "sonner";

type Props = {
  slots: Slot[] | undefined;
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  capacity: number;
  isSlotBookable: (slot: Slot) => boolean;
};

function formatTime(iso: string): string {
  return format(parseISO(iso), "HH:mm");
}

function formatDayHeader(iso: string): string {
  const d = parseISO(iso);
  const formatted = format(d, "EEEE d 'de' MMMM", { locale: es });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export function SlotsList({
  slots,
  isLoading,
  isError,
  error,
  onRetry,
  capacity,
  isSlotBookable,
}: Props) {
  const [reservationSlot, setReservationSlot] = useState<Slot | null>(null);
  const [confirmSlotId, setConfirmSlotId] = useState<string | null>(null);
  const cancelSlot = useCancelSlot();

  const grouped = useMemo(() => {
    if (!slots) return [];
    const sorted = [...slots].sort((a, b) =>
      a.startsAt.localeCompare(b.startsAt)
    );
    const groups: { date: string; items: Slot[] }[] = [];
    for (const slot of sorted) {
      const last = groups[groups.length - 1];
      if (last && isSameDay(parseISO(last.date), parseISO(slot.startsAt))) {
        last.items.push(slot);
      } else {
        groups.push({ date: slot.startsAt, items: [slot] });
      }
    }
    return groups;
  }, [slots]);

  const handleConfirmCancel = () => {
    if (!confirmSlotId) return;
    cancelSlot.mutate(confirmSlotId, {
      onSuccess: () => {
        toast.success("Turno cancelado");
        setConfirmSlotId(null);
      },
      onError: (err) => {
        toast.error(getErrorMessage(err, "No se pudo cancelar el turno"));
        setConfirmSlotId(null);
      },
    });
  };

  if (isLoading) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
        Cargando turnos...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">
          {getErrorMessage(error, "Error al cargar los turnos")}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={onRetry}
        >
          Reintentar
        </Button>
      </div>
    );
  }

  if (!slots || slots.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-card p-12 text-center">
        <Inbox className="h-8 w-8 text-muted-foreground" />
        <p className="font-medium">No se encontraron turnos</p>
        <p className="text-sm text-muted-foreground">
          Probá ajustar los filtros o cambiar el rango de fechas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {grouped.map((group) => (
        <section key={group.date} className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {formatDayHeader(group.date)}
          </h2>
          <div className="grid gap-3">
            {group.items.map((slot) => {
              const bookable = isSlotBookable(slot);
              const isCancellable =
                slot.status === "pending" || slot.status === "reserved";
              return (
                <Card key={slot.id} data-testid="slot-card">
                  <CardHeader className="flex flex-col gap-2 pb-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {formatTime(slot.startsAt)} hs
                      </CardTitle>
                      <CardDescription>
                        {slot.professional.name} — {slot.professional.specialty}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={slot.status} />
                      <span className="rounded-md border bg-muted px-2 py-0.5 text-xs font-medium">
                        {slot.activeCount}/{capacity}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <SlotReservations slot={slot} />

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => setReservationSlot(slot)}
                        disabled={!bookable}
                        data-testid="reservar-button"
                      >
                        Reservar
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => setConfirmSlotId(slot.id)}
                        disabled={!isCancellable}
                        data-testid="cancelar-turno-button"
                      >
                        Cancelar turno
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      <ReservationModal
        slot={reservationSlot}
        capacity={capacity}
        onClose={() => setReservationSlot(null)}
      />

      <ConfirmDialog
        open={confirmSlotId !== null}
        title="Cancelar turno"
        description="¿Estás seguro de que querés cancelar este turno? Se cancelarán también todas sus reservas activas."
        confirmLabel="Cancelar turno"
        isPending={cancelSlot.isPending}
        onConfirm={handleConfirmCancel}
        onOpenChange={(open) => {
          if (!open) setConfirmSlotId(null);
        }}
        destructive
        icon={<CalendarOff className="h-5 w-5" />}
      />
    </div>
  );
}
