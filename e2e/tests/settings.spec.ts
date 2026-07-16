import { test, expect } from '../fixtures/test.js';
import { ConfiguracionPage } from '../pages/configuracion.page.js';
import type { Settings } from '../../shared/types.js';

/**
 * Settings: changes to autoUpdateHour / workStart / workEnd persist
 * (verified by re-reading via the API).
 *
 * @critical
 */
test.describe('Settings @critical', () => {
  let original: Settings;

  test.beforeAll(async ({ api }) => {
    original = await api.getSettings();
  });

  test.afterAll(async ({ api }) => {
    await api.updateSettings({
      autoUpdateHour: original.autoUpdateHour,
      workStart: original.workStart,
      workEnd: original.workEnd,
    });
  });

  test('auto-update hour, work start and work end persist', async ({ page, api }) => {
    const config = new ConfiguracionPage(page);

    await config.goto();
    await config.expectLoaded();

    // Use values that are valid (HH:MM) and distinct from defaults.
    const newHour = '21:30';
    const newWorkStart = '08:30';
    const newWorkEnd = '17:30';

    await config.setAutoUpdateHour(newHour);
    await config.setWorkStart(newWorkStart);
    await config.setWorkEnd(newWorkEnd);
    await config.save();

    // Re-read via the API — this is the authoritative persistence check.
    // Give the server a moment to apply + re-register the cron.
    await expect.poll(async () => (await api.getSettings()).autoUpdateHour, {
      message: 'autoUpdateHour should persist',
      timeout: 5_000,
    }).toBe(newHour);
    const updated = await api.getSettings();
    expect(updated.autoUpdateHour).toBe(newHour);
    expect(updated.workStart).toBe(newWorkStart);
    expect(updated.workEnd).toBe(newWorkEnd);
  });
});
