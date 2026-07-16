"use client";

import { Search } from "lucide-react";
import type { Professional } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "pending", label: "Pendiente" },
  { value: "reserved", label: "Reservado" },
  { value: "done", label: "Realizado" },
  { value: "missing", label: "Perdido" },
  { value: "cancelled", label: "Cancelado" },
];

const ALL_VALUE = "__all__";

type Props = {
  from: string;
  to: string;
  status: string;
  professionalId: string;
  patient: string;
  professionals: Professional[];
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onProfessionalChange: (value: string) => void;
  onPatientChange: (value: string) => void;
};

export function FilterBar({
  from,
  to,
  status,
  professionalId,
  patient,
  professionals,
  onFromChange,
  onToChange,
  onStatusChange,
  onProfessionalChange,
  onPatientChange,
}: Props) {
  return (
    <div className="grid gap-4 rounded-lg border bg-card p-4 shadow-sm md:grid-cols-2 lg:grid-cols-5">
      <div className="space-y-1.5">
        <Label htmlFor="filter-from">Desde</Label>
        <Input
          id="filter-from"
          type="date"
          value={from}
          onChange={(e) => onFromChange(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="filter-to">Hasta</Label>
        <Input
          id="filter-to"
          type="date"
          value={to}
          onChange={(e) => onToChange(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="filter-status">Estado</Label>
        <Select
          value={status || ALL_VALUE}
          onValueChange={(v) => onStatusChange(v === ALL_VALUE ? "" : v)}
        >
          <SelectTrigger id="filter-status">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos</SelectItem>
            {STATUS_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="filter-professional">Profesional</Label>
        <Select
          value={professionalId || ALL_VALUE}
          onValueChange={(v) =>
            onProfessionalChange(v === ALL_VALUE ? "" : v)
          }
        >
          <SelectTrigger id="filter-professional">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos</SelectItem>
            {professionals.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} — {p.specialty}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="filter-patient">Paciente</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="filter-patient"
            type="search"
            placeholder="Buscar por nombre, email o teléfono"
            value={patient}
            onChange={(e) => onPatientChange(e.target.value)}
            className="pl-8"
          />
        </div>
      </div>
      <div className="md:col-span-2 lg:col-span-5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            onFromChange("");
            onToChange("");
            onStatusChange("");
            onProfessionalChange("");
            onPatientChange("");
          }}
        >
          Limpiar filtros
        </Button>
      </div>
    </div>
  );
}
