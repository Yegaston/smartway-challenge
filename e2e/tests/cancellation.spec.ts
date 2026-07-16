import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { dayOffset, localHHMM, uniquePatientTag } from '../utils/seed.js';

/**
 * Cancellation: cancelling a single reservation decrements occupancy;
 * cancelling the last active one returns the slot to `pendiente`.
 * Cancelling the whole slot moves it to `cancelado` and disables the
 * Cancelar turno action.
 *
 * @critical
 */
test.describe('Cancellation @critical', () => {
  test('cancelling the last active reservation returns the slot to pendiente', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const day = dayOffset(5);

    // Seed: 1 reservation on a fresh slot.
    const slots = await api.getSlots({ from: day, to: day });
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const hhmm = localHHMM(slot.startsAt);
    const tag = uniquePatientTag('cancel-single');
    const reservation = await api.createReservation(slot.id, {
      patientName: tag,
      patientEmail: `${tag}@example.com`,
      patientPhone: '+5401100001111',
    });

    // Sanity: slot is now reserved with 1/5.
    const before = await api.getSlots({ from: day, to: day });
    const beforeSlot = before.find((s) => s.id === slot.id);
    expect(beforeSlot?.status).toBe('reserved');
    expect(beforeSlot?.activeCount).toBe(1);

    // Drive the UI to cancel.
    await turnos.goto({ from: day, to: day });
    await turnos.expectLoaded();

    const card = turnos.slotCardByTime(hhmm, slot.professional.name);
    await expect(card).toContainText('reservado');
    await expect(card).toContainText('1/5');

    await turnos.expandReservations(hhmm, slot.professional.name);
    await turnos.clickCancelarReserva(tag);

    // After cancellation, the slot should be back to pendiente and 0/5.
    await expect(card).toContainText('pendiente');
    await expect(card).toContainText('0/5');

    const after = await api.getSlots({ from: day, to: day });
    const afterSlot = after.find((s) => s.id === slot.id);
    expect(afterSlot?.status).toBe('pending');
    expect(afterSlot?.activeCount).toBe(0);
    expect(afterSlot?.reservations.find((r) => r.id === reservation.id)?.status).toBe('cancelled');
  });

  test('cancelling a whole slot moves it to cancelado and disables the action', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const day = dayOffset(6);

    // Seed: 2 reservations so we can prove both get cancelled.
    const slots = await api.getSlots({ from: day, to: day });
    expect(slots.length).toBeGreaterThan(0);
    const slot = slots[0]!;
    const hhmm = localHHMM(slot.startsAt);
    const tag1 = uniquePatientTag('cancel-all-1');
    const tag2 = uniquePatientTag('cancel-all-2');
    const r1 = await api.createReservation(slot.id, {
      patientName: tag1,
      patientEmail: `${tag1}@example.com`,
      patientPhone: '+5401100002221',
    });
    const r2 = await api.createReservation(slot.id, {
      patientName: tag2,
      patientEmail: `${tag2}@example.com`,
      patientPhone: '+5401100002222',
    });
    expect(r1.status).toBe('active');
    expect(r2.status).toBe('active');

    await turnos.goto({ from: day, to: day });
    await turnos.expectLoaded();

    const card = turnos.slotCardByTime(hhmm, slot.professional.name);
    await expect(card).toContainText('reservado');
    await expect(card).toContainText('2/5');

    await turnos.clickCancelarTurno(hhmm, slot.professional.name);
    await turnos.confirmSlotCancel();

    // After: slot is cancelado, both reservations are cancelled, the
    // "Cancelar turno" button is disabled.
    await expect(card).toContainText('cancelado');
    await expect(turnos.cancelarTurnoButton(hhmm, slot.professional.name)).toBeDisabled();
    await expect(turnos.reservarButton(hhmm, slot.professional.name)).toBeDisabled();

    const after = await api.getSlots({ from: day, to: day });
    const afterSlot = after.find((s) => s.id === slot.id);
    expect(afterSlot?.status).toBe('cancelled');
    expect(afterSlot?.reservations.every((r) => r.status === 'cancelled')).toBe(true);
  });
});
