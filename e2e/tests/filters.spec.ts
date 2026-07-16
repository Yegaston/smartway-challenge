import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { dayOffset, localHHMM, uniquePatientTag } from '../utils/seed.js';

/**
 * Filters: every filter must update the URL search params AND the rendered
 * list. We use fresh day offsets so this test doesn't share slots with the
 * smoke test.
 *
 * @critical
 */
test.describe('Filters @critical', () => {
  test('changing the date range updates the URL and the list', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const day1 = dayOffset(1);
    const day2 = dayOffset(2);

    await turnos.goto();
    await turnos.expectLoaded();

    await turnos.setDateRange(day1, day2);
    await turnos.waitForUrlParam('from', day1);
    await turnos.waitForUrlParam('to', day2);
    await turnos.expectUrlHasParam('from', day1);
    await turnos.expectUrlHasParam('to', day2);

    const expected = await api.getSlots({ from: day1, to: day2 });
    await turnos.expectSlotCount(expected.length);
  });

  test('status filter narrows the list and updates the URL', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const from = dayOffset(0);
    const to = dayOffset(2);

    await turnos.goto({ from, to });
    await turnos.expectLoaded();

    // Filter to "Pendiente" — every freshly-generated slot should match.
    await turnos.setStatus('Pendiente');
    await turnos.waitForUrlParam('status', 'pending');
    await turnos.expectUrlHasParam('status', 'pending');

    const expected = await api.getSlots({ from, to, status: 'pending' });
    await turnos.expectSlotCount(expected.length);

    // Switching back to "Todos" removes the param.
    await turnos.setStatus('Todos');
    await turnos.waitForUrlParam('status', null);
  });

  test('professional filter narrows the list and updates the URL', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const from = dayOffset(0);
    const to = dayOffset(1);

    await turnos.goto({ from, to });
    await turnos.expectLoaded();

    const professionals = await api.getProfessionals();
    expect(professionals.length).toBeGreaterThan(0);
    const target = professionals[0]!;

    await turnos.setProfessional(target.name);
    await turnos.waitForUrlParam('professionalId', target.id);
    await turnos.expectUrlHasParam('professionalId', target.id);

    const expected = await api.getSlots({ from, to, professionalId: target.id });
    await turnos.expectSlotCount(expected.length);
  });

  test('patient search filters by reservation name', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    // Use a future-only range so all generated slots are bookable.
    const from = dayOffset(2);
    const to = dayOffset(3);

    // First create a reservation so there is something to search.
    const slots = await api.getSlots({ from, to });
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const tag = uniquePatientTag('filtro');
    await api.createReservation(slot.id, {
      patientName: tag,
      patientEmail: `${tag}@example.com`,
      patientPhone: '+5400000000',
    });

    // Wait for the patient search response before asserting — TanStack Query
    // debounces the input and the slot list reload is async.
    const slotsResponse = page.waitForResponse(
      (res) => res.url().includes('/api/slots') && res.url().includes(`patient=${tag}`),
      { timeout: 10_000 },
    );

    // Now drive the UI.
    await turnos.goto({ from, to });
    await turnos.expectLoaded();
    await turnos.setPatientSearch(tag);
    await turnos.expectUrlHasParam('patient', tag);
    await slotsResponse;

    // The list should narrow to the slot we reserved on. The frontend
    // renders the local-time HH:MM, so we format the API timestamp
    // accordingly instead of slicing the raw ISO string.
    const card = turnos.slotCardByTime(localHHMM(slot.startsAt), slot.professional.name);
    await expect(card).toBeVisible();
    await expect(card).toContainText('reservado');
  });

  test('no-results message appears when filters match nothing', async ({ page }) => {
    const turnos = new TurnosPage(page);
    await turnos.goto({ patient: 'zzz-no-such-patient-zzz' });
    await turnos.expectLoaded();

    await expect(turnos.slotCards).toHaveCount(0);
    await expect(turnos.emptyState).toBeVisible();
  });
});
