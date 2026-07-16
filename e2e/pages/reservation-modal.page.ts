import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

export interface ReservationFormData {
  patientName: string;
  patientEmail: string;
  patientPhone: string;
}

/**
 * Page Object for the "Nueva reserva" modal.
 * The modal uses Radix Dialog + react-hook-form; inputs are addressed by the
 * Spanish label text associated with `htmlFor`.
 */
export class ReservationModalPage {
  readonly page: Page;

  readonly dialog: Locator;
  readonly nameInput: Locator;
  readonly emailInput: Locator;
  readonly phoneInput: Locator;
  readonly submitButton: Locator;
  readonly cancelButton: Locator;
  readonly serverError: Locator;
  readonly fieldErrors: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dialog = page.getByRole('dialog');
    this.nameInput = page.getByLabel('Nombre del paciente');
    this.emailInput = page.getByLabel('Email');
    this.phoneInput = page.getByLabel('Teléfono');
    this.submitButton = page.getByTestId('submit-reservation');
    this.cancelButton = page.getByRole('button', { name: /^Cancelar$/ });
    // The form renders inline error messages in <p class="text-destructive">.
    this.serverError = page.getByText('No se pudo crear la reserva');
    this.fieldErrors = this.dialog.locator('p.text-destructive');
  }

  async expectOpen(): Promise<void> {
    await expect(this.dialog).toBeVisible();
    await expect(this.nameInput).toBeVisible();
  }

  async expectClosed(): Promise<void> {
    await expect(this.dialog).toBeHidden();
  }

  async fillForm(data: ReservationFormData): Promise<void> {
    await this.nameInput.fill(data.patientName);
    await this.emailInput.fill(data.patientEmail);
    await this.phoneInput.fill(data.patientPhone);
  }

  async submit(): Promise<void> {
    await this.submitButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }

  /**
   * Asserts that an error message is visible in the modal. Accepts either an
   * inline field error (from Zod client-side validation) or a server error
   * (toast that gets copied into the dialog body).
   */
  async expectError(): Promise<void> {
    // Inline <p> with destructive styling OR a toast with an error message.
    const errors = this.dialog.locator('p.text-destructive');
    await expect(errors.first()).toBeVisible();
  }
}
