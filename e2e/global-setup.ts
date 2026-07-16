import { request, type FullConfig } from '@playwright/test';
import { ApiClient } from './utils/api.js';
import { seedProfessionals, updateSettings } from './utils/seed.js';

const BACKEND_URL = 'http://localhost:3001/api';
const BACKEND_HEALTH_URL = `${BACKEND_URL}/health`;

async function waitForBackend(deadline: number): Promise<void> {
  const startedAt = Date.now();

  while (Date.now() < deadline) {
    try {
      const res = await fetch(BACKEND_HEALTH_URL, {
        headers: { accept: 'application/json' },
      });
      if (res.ok) {
        const body = (await res.json()) as { status?: string };
        if (body.status === 'ok') {
          return;
        }
      }
    } catch {
      // ignore; retry until deadline
    }
    await new Promise((r) => setTimeout(r, 500));
  }

  throw new Error(
    `Backend did not become ready at ${BACKEND_HEALTH_URL} within ${Math.round(
      (Date.now() - startedAt) / 1_000,
    )}s`,
  );
}

async function tryResetDatabase(ctx: Awaited<ReturnType<typeof request.newContext>>): Promise<void> {
  const candidates: Array<{ method: string; path: string }> = [
    { method: 'POST', path: '/test/reset' },
    { method: 'POST', path: '/test/truncate' },
    { method: 'DELETE', path: '/slots' },
    { method: 'DELETE', path: '/reservations' },
  ];
  for (const { method, path } of candidates) {
    try {
      const res = await ctx.fetch(`${BACKEND_URL}${path}`, { method, timeout: 2_000 });
      if (res.ok()) {
        // eslint-disable-next-line no-console
        console.log(`[globalSetup] reset via ${method} ${path}`);
        return;
      }
    } catch {
      // try the next
    }
  }
  // eslint-disable-next-line no-console
  console.log('[globalSetup] no reset endpoint found; relying on per-test isolation');
}

export default async function globalSetup(_config: FullConfig): Promise<void> {
  const startedAt = Date.now();
  const deadline = startedAt + 180_000;

  // 1) Wait for the backend to be up (webServer boots it before this).
  await waitForBackend(deadline);

  // 2) Try to reset; ignore failures.
  const ctx = await request.newContext({ baseURL: BACKEND_URL, timeout: 5_000 });
  try {
    await tryResetDatabase(ctx);
    await seedProfessionals(ctx);
    // 3) Move the daily cron well past the test run so it never fires
    //    mid-suite (which would flip past slots to "perdido" / "realizado").
    await updateSettings(ctx, {
      autoUpdateHour: '23:59',
      workStart: '09:00',
      workEnd: '18:00',
    });
  } finally {
    await ctx.dispose();
  }

  // 4) Sanity: confirm we can talk to the API.
  const api = new ApiClient(BACKEND_URL);
  const pros = await api.getProfessionals();
  if (pros.length < 2) {
    throw new Error(
      `Expected backend to seed 2 professionals, found ${pros.length}.`,
    );
  }
  // eslint-disable-next-line no-console
  console.log(
    `[globalSetup] ready. ${pros.length} professionals, ${Math.round(
      (Date.now() - startedAt) / 1_000,
    )}s elapsed.`,
  );
}
