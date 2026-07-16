export type SlotStatus = 'pending' | 'reserved' | 'done' | 'missing' | 'cancelled';

export type ReservationStatus = 'active' | 'cancelled';

export const SLOT_STATUS_LABELS: Record<SlotStatus, string> = {
  pending: 'pendiente',
  reserved: 'reservado',
  done: 'realizado',
  missing: 'perdido',
  cancelled: 'cancelado',
};

export const SLOT_CAPACITY = 5 as const;

export interface Professional {
  id: string;
  name: string;
  specialty: string;
}

export interface Reservation {
  id: string;
  slotId: string;
  patientName: string;
  patientEmail: string;
  patientPhone: string;
  status: ReservationStatus;
  createdAt: string;
  cancelledAt: string | null;
}

export interface Slot {
  id: string;
  professionalId: string;
  professional: Professional;
  startsAt: string;
  status: SlotStatus;
  activeCount: number;
  reservations: Reservation[];
}

export interface Settings {
  id: string;
  autoUpdateHour: string;
  workStart: string;
  workEnd: string;
}

export interface CreateReservationPayload {
  patientName: string;
  patientEmail: string;
  patientPhone: string;
}

export interface UpdateSettingsPayload {
  autoUpdateHour?: string;
  workStart?: string;
  workEnd?: string;
}

export interface SlotsQuery {
  from?: string;
  to?: string;
  status?: SlotStatus;
  professionalId?: string;
  patient?: string;
}
