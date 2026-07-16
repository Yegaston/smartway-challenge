import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { ReservationModalPage } from '../pages/reservation-modal.page.js';
import { dayOffset, localHHMM, uniquePatientTag } from '../utils/seed.js';

/**
 * Reservation flow: book a slot via the modal, observe the slot move from
 * `pendiente` → `reservado` and the occupancy badge from `0/5` → `1/5`,
 * and verify the reservation shows up in the expanded list.
 *
 * @critical
 */
test.describe('Reservation flow @critical', () => {
  test('book a reservation via the modal — slot becomes reservado and 1/5', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const modal = new ReservationModalPage(page);
    const day = dayOffset(3);

    // Seed a known slot via the API (lazy generation also handles this).
    const slots = await api.getSlots({ from: day, to: day });
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    expect(slot.status).toBe('pending');
    expect(slot.activeCount).toBe(0);

    const hhmm = localHHMM(slot.startsAt);

    // 1) Drive the UI.
    await turnos.goto({ from: day, to: day });
    await turnos.expectLoaded();

    const card = turnos.slotCardByTime(hhmm, slot.professional.name);
    await expect(card).toBeVisible();
    await expect(card).toContainText('0/5');
    await expect(card).toContainText('pendiente');

    await turnos.clickReservar(hhmm, slot.professional.name);
    await modal.expectOpen();

    const patientName = uniquePatientTag('paciente');
    await modal.fillForm({
      patientName,
      patientEmail: `${patientName}@example.com`,
      patientPhone: '+5401155550000',
    });
    await modal.submit();
    await modal.expectClosed();

    // 2) The card now shows 1/5 and "reservado".
    await expect(card).toContainText('1/5');
    await expect(card).toContainText('reservado');

    // 3) The reservation shows up in the expanded list.
    await turnos.expandReservations(hhmm);
    await expect(card).toContainText(patientName);

    // 4) Backend agrees.
    const after = await api.getSlots({ from: day, to: day });
    const updated = after.find((s) => s.id === slot.id);
    expect(updated?.status).toBe('reserved');
    expect(updated?.activeCount).toBe(1);
    expect(
      updated?.reservations.some((r) => r.patientName === patientName && r.status === 'active'),
    ).toBe(true);
  });
});
