import type { SlotStatus } from "@shared/types";
import { SLOT_STATUS_LABELS } from "@shared/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type VariantKey = "pendiente" | "reservado" | "realizado" | "perdido" | "cancelado";

const STATUS_TO_VARIANT: Record<SlotStatus, VariantKey> = {
  pending: "pendiente",
  reserved: "reservado",
  done: "realizado",
  missing: "perdido",
  cancelled: "cancelado",
};

export function StatusBadge({
  status,
  className,
}: {
  status: SlotStatus;
  className?: string;
}) {
  return (
    <Badge
      variant={STATUS_TO_VARIANT[status]}
      className={cn("uppercase tracking-wide", className)}
    >
      {SLOT_STATUS_LABELS[status]}
    </Badge>
  );
}
