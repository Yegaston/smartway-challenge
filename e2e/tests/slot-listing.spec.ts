import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { dayOffset, localHHMM } from '../utils/seed.js';

/**
 * Smoke test: `/turnos` loads with the filter bar and a default date range
 * that covers today. We also assert that the API-generated slots are visible
 * after navigation (one round-trip from UI to backend).
 *
 * @smoke @critical
 */
test.describe('Slot listing', () => {
  test('@smoke @critical /turnos loads with filter bar and default date range = today', async ({ page, api }) => {
    const turnos = new TurnosPage(page);

    // 1) Navigate.
    await turnos.goto();
    await turnos.expectLoaded();

    // 2) Default date range = today (single-day window).
    const today = dayOffset(0);
    await expect(turnos.dateFromInput).toHaveValue(today);
    await expect(turnos.dateToInput).toHaveValue(today);

    // 3) No filter applied by default — no URL params.
    await turnos.expectUrlParamMissing('status');
    await turnos.expectUrlParamMissing('professionalId');
    await turnos.expectUrlParamMissing('patient');
    await expect(turnos.patientSearchInput).toHaveValue('');

    // 4) Backend must have generated at least one slot for today.
    //    09:00–18:00 with 30-min steps = 18 slots per professional × 2 profs.
    const slots = await api.getSlots({ from: today, to: today });
    expect(slots.length, 'backend should generate slots for today').toBeGreaterThan(0);

    // 5) The slot list renders without showing the empty state.
    await expect(turnos.slotCards.first()).toBeVisible();
    await expect(turnos.emptyState).toBeHidden();
  });

  test('slot cards show professional, time and an X/5 occupancy badge', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const today = dayOffset(0);
    await turnos.goto();
    await turnos.expectLoaded();

    const slots = await api.getSlots({ from: today, to: today });
    expect(slots.length).toBeGreaterThan(0);
    const first = slots[0]!;

    const card = turnos.slotCardByTime(localHHMM(first.startsAt), first.professional.name);
    await expect(card).toBeVisible();
    // Occupancy shown as "0/5" for an empty slot.
    await expect(card).toContainText('0/5');
    // Professional name appears somewhere in the card.
    await expect(card).toContainText(first.professional.name);
  });
});
