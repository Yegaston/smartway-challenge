"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, parseISO } from "date-fns";
import { es } from "date-fns/locale";
import type { Slot } from "@shared/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCreateReservation } from "@/lib/api/use-reservations";
import { ApiError } from "@/lib/api/client";
import { toast } from "sonner";

const formSchema = z.object({
  patientName: z.string().min(1, "El nombre es obligatorio"),
  patientEmail: z
    .string()
    .min(1, "El email es obligatorio")
    .email("Email inválido"),
  patientPhone: z.string().min(1, "El teléfono es obligatorio"),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY_VALUES: FormValues = {
  patientName: "",
  patientEmail: "",
  patientPhone: "",
};

type Props = {
  slot: Slot | null;
  capacity: number;
  onClose: () => void;
};

export function ReservationModal({ slot, onClose }: Props) {
  const open = slot !== null;
  const createReservation = useCreateReservation();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    if (open) {
      form.reset(EMPTY_VALUES);
      setSubmitError(null);
    }
  }, [open, slot?.id, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (!slot) return;
    setSubmitError(null);
    try {
      await createReservation.mutateAsync({
        slotId: slot.id,
        payload: values,
      });
      toast.success("Reserva creada");
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo crear la reserva";
      setSubmitError(msg);
      toast.error(msg);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nueva reserva</DialogTitle>
          {slot && (
            <DialogDescription>
              {format(parseISO(slot.startsAt), "EEEE d 'de' MMMM 'a las' HH:mm", {
                locale: es,
              })}
              {" — "}
              {slot.professional.name}
              {" ("}
              {slot.activeCount}/{slot ? "5" : "5"}
              {")"}
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="patientName">Nombre del paciente</Label>
            <Input
              id="patientName"
              {...form.register("patientName")}
              aria-invalid={!!form.formState.errors.patientName}
            />
            {form.formState.errors.patientName && (
              <p className="text-xs text-destructive">
                {form.formState.errors.patientName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="patientEmail">Email</Label>
            <Input
              id="patientEmail"
              type="email"
              {...form.register("patientEmail")}
              aria-invalid={!!form.formState.errors.patientEmail}
            />
            {form.formState.errors.patientEmail && (
              <p className="text-xs text-destructive">
                {form.formState.errors.patientEmail.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="patientPhone">Teléfono</Label>
            <Input
              id="patientPhone"
              type="tel"
              {...form.register("patientPhone")}
              aria-invalid={!!form.formState.errors.patientPhone}
            />
            {form.formState.errors.patientPhone && (
              <p className="text-xs text-destructive">
                {form.formState.errors.patientPhone.message}
              </p>
            )}
          </div>
          {submitError && (
            <p className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-xs text-destructive">
              {submitError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={createReservation.isPending}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={createReservation.isPending}
              data-testid="submit-reservation"
            >
              {createReservation.isPending ? "Guardando..." : "Reservar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
