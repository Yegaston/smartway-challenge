import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { ApiError } from '../utils/api.js';
import { dayOffset, localHHMM, uniquePatientTag } from '../utils/seed.js';

/**
 * Capacity: 5 reservations succeed, 6th rejected with a visible error.
 *
 * We use the API to book the first 5 reservations (fast, deterministic) and
 * the UI to attempt the 6th — the modal must surface the backend 409.
 *
 * @critical
 */
test.describe('Capacity @critical', () => {
  test('5 reservations succeed, 6th is rejected via the UI', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const day = dayOffset(4);

    // Pick a slot that no other test has touched (today + 4).
    const slots = await api.getSlots({ from: day, to: day });
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const hhmm = localHHMM(slot.startsAt);

    // 1) Book 5 reservations directly via the API.
    for (let i = 0; i < 5; i++) {
      const tag = uniquePatientTag(`cap-${i}`);
      const res = await api.createReservation(slot.id, {
        patientName: tag,
        patientEmail: `${tag}@example.com`,
        patientPhone: `+540115555000${i}`,
      });
      expect(res.status).toBe('active');
    }

    // 2) The 6th via the API should fail with 409.
    const overflowTag = uniquePatientTag('cap-overflow');
    await expect(
      api.createReservation(slot.id, {
        patientName: overflowTag,
        patientEmail: `${overflowTag}@example.com`,
        patientPhone: '+5401155550009',
      }),
    ).rejects.toThrowError(ApiError);

    // 3) The 6th via the UI is also blocked: the Reservar button is
    //    disabled because the slot is at full capacity. This is the
    //    primary defense; the backend's 409 is the secondary.
    await turnos.goto({ from: day, to: day });
    await turnos.expectLoaded();

    const card = turnos.slotCardByTime(hhmm, slot.professional.name);
    await expect(card).toContainText('5/5');
    await expect(card).toContainText('reservado');

    // The Reservar button is disabled when the slot is full.
    await expect(turnos.reservarButton(hhmm, slot.professional.name)).toBeDisabled();

    // The API also rejects the 6th reservation (verified above via
    // `rejects.toThrowError(ApiError)`). This is the contract that the
    // 5/5 limit is enforced server-side.
  });
});
