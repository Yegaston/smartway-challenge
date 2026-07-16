"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SLOT_STATUS_LABELS, type SlotStatus, type SlotsQuery } from "@shared/types";
import { useProfessionals } from "@/lib/api/use-professionals";
import { useSlots, isTerminalStatus } from "@/lib/api/use-slots";
import { FilterBar } from "@/components/turnos/filter-bar";
import { SlotsList } from "@/components/turnos/slots-list";
import { SLOT_CAPACITY } from "@shared/types";

const STATUS_VALUES: SlotStatus[] = [
  "pending",
  "reserved",
  "done",
  "missing",
  "cancelled",
];

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00`);
  return !Number.isNaN(d.getTime());
}

function normalizeDate(value: string | null | undefined, fallback: string): string {
  if (!value) return fallback;
  return isValidDate(value) ? value : fallback;
}

function isSlotStatus(value: string | null | undefined): value is SlotStatus {
  return !!value && (STATUS_VALUES as string[]).includes(value);
}

export function TurnosView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const today = useMemo(() => todayIso(), []);

  const from = normalizeDate(searchParams.get("from"), today);
  const to = normalizeDate(searchParams.get("to"), today);
  const statusParam = searchParams.get("status");
  const status: SlotStatus | undefined = isSlotStatus(statusParam)
    ? statusParam
    : undefined;
  const professionalId = searchParams.get("professionalId") ?? undefined;
  const patientParam = searchParams.get("patient") ?? "";

  const [patientInput, setPatientInput] = useState<string>(patientParam);
  const [debouncedPatient, setDebouncedPatient] = useState<string>(patientParam);

  useEffect(() => {
    setPatientInput(patientParam);
    setDebouncedPatient(patientParam);
  }, [patientParam]);

  useEffect(() => {
    if (patientInput === debouncedPatient) return;
    const t = setTimeout(() => setDebouncedPatient(patientInput), 300);
    return () => clearTimeout(t);
  }, [patientInput, debouncedPatient]);

  useEffect(() => {
    if (debouncedPatient === patientParam) return;
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedPatient) {
      params.set("patient", debouncedPatient);
    } else {
      params.delete("patient");
    }
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [debouncedPatient, patientParam, pathname, router, searchParams]);

  const updateParams = useCallback(
    (mutate: (params: URLSearchParams) => void) => {
      const params = new URLSearchParams(searchParams.toString());
      mutate(params);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const handleFromChange = (value: string) => {
    updateParams((p) => {
      if (value) p.set("from", value);
      else p.delete("from");
    });
  };
  const handleToChange = (value: string) => {
    updateParams((p) => {
      if (value) p.set("to", value);
      else p.delete("to");
    });
  };
  const handleStatusChange = (value: string) => {
    updateParams((p) => {
      if (value) p.set("status", value);
      else p.delete("status");
    });
  };
  const handleProfessionalChange = (value: string) => {
    updateParams((p) => {
      if (value) p.set("professionalId", value);
      else p.delete("professionalId");
    });
  };
  const handlePatientInputChange = (value: string) => {
    setPatientInput(value);
  };

  const filters: SlotsQuery = useMemo(
    () => ({
      from,
      to,
      status,
      professionalId,
      patient: debouncedPatient || undefined,
    }),
    [from, to, status, professionalId, debouncedPatient]
  );

  const professionalsQuery = useProfessionals();
  const slotsQuery = useSlots(filters);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Turnos</h1>
        <p className="text-sm text-muted-foreground">
          Listado de turnos con filtros por fecha, estado, profesional y paciente.
        </p>
      </div>

      <FilterBar
        from={from}
        to={to}
        status={status ?? ""}
        professionalId={professionalId ?? ""}
        patient={patientInput}
        professionals={professionalsQuery.data ?? []}
        onFromChange={handleFromChange}
        onToChange={handleToChange}
        onStatusChange={handleStatusChange}
        onProfessionalChange={handleProfessionalChange}
        onPatientChange={handlePatientInputChange}
      />

      <SlotsList
        slots={slotsQuery.data}
        isLoading={slotsQuery.isLoading}
        isError={slotsQuery.isError}
        error={slotsQuery.error}
        onRetry={() => slotsQuery.refetch()}
        capacity={SLOT_CAPACITY}
        isSlotBookable={(slot) =>
          !isTerminalStatus(slot.status) &&
          new Date(slot.startsAt).getTime() > Date.now() &&
          slot.activeCount < SLOT_CAPACITY
        }
      />

      <p className="sr-only" aria-live="polite">
        {SLOT_STATUS_LABELS.pending}
      </p>
    </div>
  );
}
