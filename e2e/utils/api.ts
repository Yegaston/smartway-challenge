import type {
  CreateReservationPayload,
  Professional,
  Reservation,
  Settings,
  Slot,
  SlotStatus,
  SlotsQuery,
  UpdateSettingsPayload,
} from '../../shared/types.js';

export interface ApiErrorBody {
  statusCode?: number;
  message?: string | string[];
  error?: string;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | undefined;

  constructor(status: number, message: string, body?: ApiErrorBody) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export class ApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string = 'http://localhost:3001/api') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private url(path: string, query?: Record<string, string | number | undefined>): string {
    const base = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    if (!query) return base;
    const usp = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === '') continue;
      usp.set(k, String(v));
    }
    const qs = usp.toString();
    return qs ? `${base}?${qs}` : base;
  }

  private async request<T>(
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    init?: { query?: Record<string, string | number | undefined>; body?: unknown },
  ): Promise<T> {
    const url = this.url(path, init?.query);
    const res = await fetch(url, {
      method,
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
    });

    if (!res.ok) {
      let body: ApiErrorBody | undefined;
      try {
        body = (await res.json()) as ApiErrorBody;
      } catch {
        // ignore JSON parse errors on error responses
      }
      const message = Array.isArray(body?.message)
        ? body!.message.join('; ')
        : (body?.message ?? res.statusText ?? `HTTP ${res.status}`);
      throw new ApiError(res.status, message, body);
    }

    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  async health(): Promise<{ status?: string; ok?: boolean }> {
    return this.request('GET', '/health');
  }

  async getProfessionals(): Promise<Professional[]> {
    return this.request<Professional[]>('GET', '/professionals');
  }

  async getSlots(query: SlotsQuery = {}): Promise<Slot[]> {
    return this.request<Slot[]>('GET', '/slots', { query: { ...query } });
  }

  async createReservation(
    slotId: string,
    payload: CreateReservationPayload,
  ): Promise<Reservation> {
    return this.request<Reservation>('POST', `/slots/${encodeURIComponent(slotId)}/reservations`, {
      body: payload,
    });
  }

  async cancelReservation(reservationId: string): Promise<Reservation> {
    return this.request<Reservation>('PATCH', `/reservations/${encodeURIComponent(reservationId)}/cancel`);
  }

  async cancelSlot(slotId: string): Promise<Slot> {
    return this.request<Slot>('PATCH', `/slots/${encodeURIComponent(slotId)}/cancel`);
  }

  async getSettings(): Promise<Settings> {
    return this.request<Settings>('GET', '/settings');
  }

  async updateSettings(payload: UpdateSettingsPayload): Promise<Settings> {
    return this.request<Settings>('PATCH', '/settings', { body: payload });
  }
}

export function buildSlotsQuery(input: {
  from?: Date | string;
  to?: Date | string;
  status?: SlotStatus;
  professionalId?: string;
  patient?: string;
}): SlotsQuery {
  const out: SlotsQuery = {};
  if (input.from !== undefined) {
    out.from = input.from instanceof Date ? input.from.toISOString() : input.from;
  }
  if (input.to !== undefined) {
    out.to = input.to instanceof Date ? input.to.toISOString() : input.to;
  }
  if (input.status) out.status = input.status;
  if (input.professionalId) out.professionalId = input.professionalId;
  if (input.patient) out.patient = input.patient;
  return out;
}
