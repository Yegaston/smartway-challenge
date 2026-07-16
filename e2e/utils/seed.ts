import type { APIRequestContext } from '@playwright/test';
import { ApiClient } from './api.js';
import type { UpdateSettingsPayload } from '../../shared/types.js';

const BACKEND_URL = 'http://localhost:3001/api';

/**
 * Truncates the database so each Playwright run starts clean.
 * Tries (in order):
 *   1. POST /test/reset         — preferred, when backend exposes a test reset hook
 *   2. POST /test/truncate      — alt endpoint name
 *   3. DELETE /slots            — only if backend defines it
 *   4. DELETE /reservations     — only if backend defines it
 *
 * Returns true if any reset was performed, false otherwise. The caller can
 * decide whether to fail or simply trust the in-memory backend to start clean.
 */
export async function resetDatabase(ctx: APIRequestContext): Promise<boolean> {
  const candidates: Array<{ method: string; path: string }> = [
    { method: 'POST', path: '/test/reset' },
    { method: 'POST', path: '/test/truncate' },
    { method: 'DELETE', path: '/slots' },
    { method: 'DELETE', path: '/reservations' },
  ];

  for (const { method, path } of candidates) {
    try {
      const res = await ctx.fetch(`${BACKEND_URL}${path}`, { method });
      if (res.ok()) return true;
    } catch {
      // try the next candidate
    }
  }
  return false;
}

/**
 * Ensures 2 professionals exist. Trusts the backend's first-boot seed when
 * GET /professionals already returns them; otherwise tries a couple of common
 * test-seed endpoint shapes.
 */
export async function seedProfessionals(ctx: APIRequestContext): Promise<void> {
  const api = new ApiClient(BACKEND_URL);
  const existing = await api.getProfessionals();
  if (existing.length >= 2) return;

  for (const path of ['/test/seed', '/test/professionals', '/admin/seed']) {
    try {
      const res = await ctx.fetch(`${BACKEND_URL}${path}`, { method: 'POST', timeout: 2_000 });
      if (res.ok()) return;
    } catch {
      // try the next
    }
  }

  throw new Error(
    `Expected backend to seed 2 professionals but found ${existing.length}. ` +
      `Either rely on backend first-boot seed or expose /test/seed.`,
  );
}

export async function updateSettings(
  _ctx: APIRequestContext,
  payload: UpdateSettingsPayload,
): Promise<void> {
  const api = new ApiClient(BACKEND_URL);
  await api.updateSettings(payload);
}

/**
 * YYYY-MM-DD for `today + offsetDays` in local time.
 * Matches the working-hours slot generation window.
 */
export function dayOffset(offsetDays: number, base: Date = new Date()): string {
  const d = new Date(base);
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Date for `today + offsetDays` at local HH:MM (used to identify a specific slot). */
export function dayAtTime(offsetDays: number, hhmm: string, base: Date = new Date()): Date {
  const parts = hhmm.split(':');
  const h = Number.parseInt(parts[0] ?? '0', 10);
  const m = Number.parseInt(parts[1] ?? '0', 10);
  const d = new Date(base);
  d.setDate(d.getDate() + offsetDays);
  d.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

/** Find the first slot in a list that starts at the given ISO time (exact ms match). */
export function findSlotByStart<T extends { startsAt: string }>(
  slots: T[],
  isoStart: string,
): T | undefined {
  const targetMs = new Date(isoStart).getTime();
  return slots.find((s) => new Date(s.startsAt).getTime() === targetMs);
}

/**
 * Format an ISO timestamp as the local HH:MM that the frontend renders
 * inside each slot card. The backend stores everything in UTC; the UI uses
 * the browser's local timezone to render "09:00 hs", so the two don't
 * line up at `iso.slice(11, 16)`.
 */
export function localHHMM(iso: string): string {
  const d = new Date(iso);
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/** Random-ish unique patient tag (no external deps). */
export function uniquePatientTag(prefix: string = 'e2e'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
