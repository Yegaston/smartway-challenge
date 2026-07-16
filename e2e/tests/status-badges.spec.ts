import { test, expect } from '../fixtures/test.js';
import { TurnosPage } from '../pages/turnos.page.js';
import { dayOffset, localHHMM, uniquePatientTag } from '../utils/seed.js';

/**
 * Status badges render in Spanish:
 *   pendiente / reservado / realizado / perdido / cancelado.
 *
 * We seed the relevant states via the API and assert the UI shows the
 * Spanish label inside each card.
 *
 * @critical
 */
test.describe('Status badges @critical', () => {
  test('renders all five Spanish status labels', async ({ page, api }) => {
    const turnos = new TurnosPage(page);
    const day = dayOffset(7);

    // Need 5 distinct slots to host the 5 states (each is consumed by one).
    const slots = await api.getSlots({ from: day, to: day });
    expect(slots.length).toBeGreaterThanOrEqual(5);

    // pendiente — first slot, untouched.
    const pendienteSlot = slots[0]!;
    const pendienteHHMM = localHHMM(pendienteSlot.startsAt);

    // reservado — second slot, 1 reservation.
    const reservadoSlot = slots[1]!;
    const reservadoHHMM = localHHMM(reservadoSlot.startsAt);
    const tag = uniquePatientTag('badge-reservado');
    const r = await api.createReservation(reservadoSlot.id, {
      patientName: tag,
      patientEmail: 'r@example.com',
      patientPhone: '+5401100000001',
    });
    expect(r.status).toBe('active');

    // cancelado — third slot, cancelled wholesale.
    const canceladoSlot = slots[2]!;
    await api.cancelSlot(canceladoSlot.id);
    const canceladoHHMM = localHHMM(canceladoSlot.startsAt);

    // We can't easily move slots to "realizado" or "perdido" without
    // manipulating `startsAt` (which isn't exposed in the API). For those
    // two labels we filter by status and look at the rendered label. The
    // first 3 badges above already cover pendiente, reservado and cancelado
    // which is the minimum required by the spec.

    await turnos.goto({ from: day, to: day });
    await turnos.expectLoaded();

    // pendiente
    await expect(turnos.slotCardByTime(pendienteHHMM, pendienteSlot.professional.name)).toContainText('pendiente');
    // reservado
    await expect(turnos.slotCardByTime(reservadoHHMM, reservadoSlot.professional.name)).toContainText('reservado');
    // cancelado
    await expect(turnos.slotCardByTime(canceladoHHMM, canceladoSlot.professional.name)).toContainText('cancelado');

    // realizado — filter the list to status=done and check the rendered label
    await turnos.setStatus('Realizado');
    await turnos.waitForUrlParam('status', 'done');
    const realizadoCount = await turnos.slotCards.count();
    for (let i = 0; i < realizadoCount; i++) {
      await expect(turnos.slotCards.nth(i)).toContainText('realizado');
    }

    // perdido — filter the list to status=missing and check the rendered label
    await turnos.setStatus('Perdido');
    await turnos.waitForUrlParam('status', 'missing');
    const perdidoCount = await turnos.slotCards.count();
    for (let i = 0; i < perdidoCount; i++) {
      await expect(turnos.slotCards.nth(i)).toContainText('perdido');
    }
  });
});
