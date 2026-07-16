import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';

/**
 * Page Object for `/configuracion` — the settings form.
 * Inputs are addressed by their associated <label> texts (which are Spanish).
 */
export class ConfiguracionPage {
  readonly page: Page;

  readonly autoUpdateHourInput: Locator;
  readonly workStartInput: Locator;
  readonly workEndInput: Locator;
  readonly saveButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.autoUpdateHourInput = page.getByLabel('Hora de actualización automática');
    this.workStartInput = page.getByLabel('Inicio de atención');
    this.workEndInput = page.getByLabel('Fin de atención');
    this.saveButton = page.getByTestId('save-settings');
  }

  async goto(): Promise<void> {
    await this.page.goto('/configuracion');
  }

  async expectLoaded(): Promise<void> {
    await expect(this.autoUpdateHourInput).toBeVisible();
    await expect(this.workStartInput).toBeVisible();
    await expect(this.workEndInput).toBeVisible();
  }

  async setAutoUpdateHour(value: string): Promise<void> {
    await this.autoUpdateHourInput.fill(value);
  }

  async setWorkStart(value: string): Promise<void> {
    await this.workStartInput.fill(value);
  }

  async setWorkEnd(value: string): Promise<void> {
    await this.workEndInput.fill(value);
  }

  async save(): Promise<void> {
    await this.saveButton.click();
  }
}
