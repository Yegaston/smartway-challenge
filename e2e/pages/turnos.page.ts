import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

/**
 * Page Object for `/turnos` — the main slot list.
 *
 * The frontend uses Radix Selects (not native <select>) for status /
 * professional and an <input type="date"> for the range. We use the label
 * associations (`<Label htmlFor="…">`) to address the controls, which is
 * resilient to class names and accessible to screen readers.
 */
export class TurnosPage {
  readonly page: Page;

  // ---- Filter bar -------------------------------------------------------
  readonly dateFromInput: Locator;
  readonly dateToInput: Locator;
  readonly statusSelect: Locator;
  readonly professionalSelect: Locator;
  readonly patientSearchInput: Locator;
  readonly clearFiltersButton: Locator;

  // ---- Slot list --------------------------------------------------------
  readonly slotCards: Locator;
  readonly emptyState: Locator;
  readonly loadingIndicator: Locator;

  // ---- Confirm dialog (Cancelar turno) ----------------------------------
  readonly confirmDialog: Locator;
  readonly confirmButton: Locator;

  constructor(page: Page) {
    this.page = page;

    this.dateFromInput = page.getByLabel('Desde');
    this.dateToInput = page.getByLabel('Hasta');
    this.statusSelect = page.getByLabel('Estado');
    this.professionalSelect = page.getByLabel('Profesional');
    this.patientSearchInput = page.getByLabel('Paciente');
    this.clearFiltersButton = page.getByRole('button', { name: /limpiar filtros/i });

    this.slotCards = page.getByTestId('slot-card');
    this.emptyState = page.getByText('No se encontraron turnos');
    this.loadingIndicator = page.getByText('Cargando turnos');

    this.confirmDialog = page.getByRole('alertdialog');
    this.confirmButton = page.getByTestId('confirm-button');
  }

  async goto(query?: Record<string, string>): Promise<void> {
    let url = '/turnos';
    if (query && Object.keys(query).length > 0) {
      const usp = new URLSearchParams();
      for (const [k, v] of Object.entries(query)) usp.set(k, v);
      url = `${url}?${usp.toString()}`;
    }
    await this.page.goto(url);
  }

  async expectLoaded(): Promise<void> {
    await expect(this.dateFromInput).toBeVisible();
    await expect(this.patientSearchInput).toBeVisible();
  }

  // ---- Date range -------------------------------------------------------

  /**
   * Sets the date range. We need to dispatch a real `change` event after
   * setting the value because React's controlled <input type="date"> only
   * commits to state on a `change` event — `fill()` does fire that event
   * but Next.js' rapid dev-mode HMR can occasionally swallow it. The
   * explicit dispatch keeps the test resilient to dev-mode churn.
   */
  async setDateRange(from: string, to: string): Promise<void> {
    await this.setDateInput(this.dateFromInput, from);
    await this.setDateInput(this.dateToInput, to);
  }

  private async setDateInput(locator: Locator, value: string): Promise<void> {
    await locator.click();
    await locator.fill('');
    await locator.fill(value);
    // Force a `change` event in case fill's auto-event was missed.
    await locator.evaluate((el, v) => {
      const input = el as HTMLInputElement;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(input, v);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  }

  // ---- Radix Select wrappers --------------------------------------------
  // Radix Selects render as a button-like trigger; clicking it opens a popover
  // with options. selectOption / fill don't work — we go through the UI.

  private async pickFromSelect(trigger: Locator, optionLabel: string | RegExp): Promise<void> {
    await trigger.click();
    const option = this.page.getByRole('option', { name: optionLabel });
    await option.waitFor({ state: 'visible' });
    await option.click();
  }

  async setStatus(label: 'Todos' | 'Pendiente' | 'Reservado' | 'Realizado' | 'Perdido' | 'Cancelado'): Promise<void> {
    await this.pickFromSelect(this.statusSelect, label);
  }

  async setProfessional(label: 'Todos' | RegExp | string): Promise<void> {
    if (label === 'Todos') {
      await this.pickFromSelect(this.professionalSelect, 'Todos');
    } else if (typeof label === 'string') {
      // Match the option whose text starts with the professional name
      await this.pickFromSelect(this.professionalSelect, new RegExp(`^${label}`));
    } else {
      await this.pickFromSelect(this.professionalSelect, label);
    }
  }

  async setProfessionalById(_professionalId: string, displayName: string): Promise<void> {
    await this.pickFromSelect(this.professionalSelect, new RegExp(`^${displayName}`));
  }

  async setPatientSearch(text: string): Promise<void> {
    await this.patientSearchInput.fill(text);
    // The frontend debounces 300ms; wait for the URL to reflect the change.
    if (text === '') {
      await this.page.waitForURL((u) => !u.searchParams.has('patient'), { timeout: 2_000 }).catch(() => {});
    } else {
      await this.page.waitForURL((u) => u.searchParams.get('patient') === text, { timeout: 2_000 });
    }
  }

  // ---- Slot list assertions ---------------------------------------------

  async expectSlotCount(count: number): Promise<void> {
    if (count === 0) {
      await expect(this.slotCards).toHaveCount(0);
      return;
    }
    await expect(this.slotCards).toHaveCount(count);
  }

  /**
   * Returns the locator for the card whose time label matches the given
   * `HH:MM hs` (e.g. "09:00 hs"). Use this to address a specific slot when
   * the testid is shared across all cards.
   *
   * If `professionalName` is provided, the match is further narrowed by the
   * professional's name (which the card renders). When multiple slots share
   * the same time (one per professional) you must pass a professional name
   * to disambiguate, or use `.first()` on the returned locator.
   */
  slotCardByTime(hhmm: string, professionalName?: string): Locator {
    if (professionalName) {
      return this.slotCards.filter({
        hasText: `${hhmm} hs`,
      }).filter({
        hasText: professionalName,
      });
    }
    return this.slotCards.filter({ hasText: `${hhmm} hs` });
  }

  /** Reservar button inside a specific slot card. */
  reservarButton(hhmm: string, professionalName?: string): Locator {
    return this.slotCardByTime(hhmm, professionalName).getByTestId('reservar-button');
  }

  /** Cancelar turno button inside a specific slot card. */
  cancelarTurnoButton(hhmm: string, professionalName?: string): Locator {
    return this.slotCardByTime(hhmm, professionalName).getByTestId('cancelar-turno-button');
  }

  /** Toggle that expands the reservation list inside a specific slot card. */
  toggleReservationsButton(hhmm: string, professionalName?: string): Locator {
    return this.slotCardByTime(hhmm, professionalName).getByTestId('toggle-reservations');
  }

  /** Cancelar reserva button for a specific reservation (matched by patient name text). */
  cancelarReservaButton(patientName: string): Locator {
    return this.page
      .getByTestId('cancelar-reserva-button')
      .filter({ has: this.page.locator('xpath=ancestor::li').filter({ hasText: patientName }) });
  }

  async clickReservar(hhmm: string, professionalName?: string): Promise<void> {
    await this.reservarButton(hhmm, professionalName).click();
  }

  async clickCancelarTurno(hhmm: string, professionalName?: string): Promise<void> {
    await this.cancelarTurnoButton(hhmm, professionalName).click();
  }

  async clickCancelarReserva(patientName: string): Promise<void> {
    await this.cancelarReservaButton(patientName).click();
  }

  async expandReservations(hhmm: string, professionalName?: string): Promise<void> {
    await this.toggleReservationsButton(hhmm, professionalName).click();
  }

  async confirmSlotCancel(): Promise<void> {
    await this.confirmButton.click();
  }

  // ---- URL assertions ---------------------------------------------------

  async expectUrlHasParam(name: string, value?: string): Promise<void> {
    const url = new URL(this.page.url());
    const actual = url.searchParams.get(name);
    if (value === undefined) {
      expect(actual, `URL should have ?${name}=…`).not.toBeNull();
    } else {
      expect(actual, `URL ?${name}=`).toBe(value);
    }
  }

  async expectUrlParamMissing(name: string): Promise<void> {
    const url = new URL(this.page.url());
    expect(url.searchParams.get(name), `URL should not have ?${name}=`).toBeNull();
  }

  /** Wait for a specific URL param to reach a value (or be removed). */
  async waitForUrlParam(name: string, value: string | null, timeout = 5_000): Promise<void> {
    await this.page.waitForURL(
      (u) => {
        const v = u.searchParams.get(name);
        return value === null ? v === null : v === value;
      },
      { timeout },
    );
  }
}
