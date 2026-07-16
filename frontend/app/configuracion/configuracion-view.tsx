"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSettings, useUpdateSettings } from "@/lib/api/use-settings";
import { ApiError } from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toast } from "sonner";

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

const formSchema = z.object({
  autoUpdateHour: z
    .string()
    .min(1, "La hora de actualización es obligatoria")
    .regex(TIME_REGEX, "Formato HH:MM requerido"),
  workStart: z
    .string()
    .min(1, "La hora de inicio es obligatoria")
    .regex(TIME_REGEX, "Formato HH:MM requerido"),
  workEnd: z
    .string()
    .min(1, "La hora de fin es obligatoria")
    .regex(TIME_REGEX, "Formato HH:MM requerido"),
});

type FormValues = z.infer<typeof formSchema>;

const EMPTY: FormValues = {
  autoUpdateHour: "",
  workStart: "",
  workEnd: "",
};

export function ConfiguracionView() {
  const settingsQuery = useSettings();
  const updateSettings = useUpdateSettings();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: EMPTY,
  });

  useEffect(() => {
    if (settingsQuery.data) {
      form.reset({
        autoUpdateHour: settingsQuery.data.autoUpdateHour,
        workStart: settingsQuery.data.workStart,
        workEnd: settingsQuery.data.workEnd,
      });
    }
  }, [settingsQuery.data, form]);

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await updateSettings.mutateAsync(values);
      toast.success("Configuración guardada");
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "No se pudo guardar la configuración";
      toast.error(msg);
    }
  });

  if (settingsQuery.isLoading) {
    return (
      <div className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
        Cargando configuración...
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-6 text-sm">
        <p className="font-medium text-destructive">
          {settingsQuery.error instanceof ApiError
            ? settingsQuery.error.message
            : "Error al cargar la configuración"}
        </p>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => settingsQuery.refetch()}
        >
          Reintentar
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Configuración</h1>
        <p className="text-sm text-muted-foreground">
          Ajustes generales del sistema de turnos.
        </p>
      </div>

      <form onSubmit={onSubmit} noValidate>
        <Card>
          <CardHeader>
            <CardTitle>Horarios</CardTitle>
            <CardDescription>
              La hora de actualización automática define cuándo se ejecuta la
              tarea diaria que cierra los turnos pasados. Los cambios en el
              horario de atención solo afectan a los días que aún no fueron
              generados.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="autoUpdateHour">
                Hora de actualización automática
              </Label>
              <Input
                id="autoUpdateHour"
                type="time"
                step={60}
                {...form.register("autoUpdateHour")}
                aria-invalid={!!form.formState.errors.autoUpdateHour}
              />
              {form.formState.errors.autoUpdateHour && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.autoUpdateHour.message}
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="workStart">Inicio de atención</Label>
                <Input
                  id="workStart"
                  type="time"
                  step={60}
                  {...form.register("workStart")}
                  aria-invalid={!!form.formState.errors.workStart}
                />
                {form.formState.errors.workStart && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.workStart.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="workEnd">Fin de atención</Label>
                <Input
                  id="workEnd"
                  type="time"
                  step={60}
                  {...form.register("workEnd")}
                  aria-invalid={!!form.formState.errors.workEnd}
                />
                {form.formState.errors.workEnd && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.workEnd.message}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
          <CardFooter className="justify-end">
            <Button
              type="submit"
              disabled={updateSettings.isPending}
              data-testid="save-settings"
            >
              {updateSettings.isPending ? "Guardando..." : "Guardar"}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
}
