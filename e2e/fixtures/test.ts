import { test as base, type APIRequestContext, type Page } from '@playwright/test';
import { ApiClient } from '../utils/api.js';

const BACKEND_URL = 'http://localhost:3001/api';

/**
 * Extends the base Playwright test with:
 *  - `api`: a typed ApiClient bound to the running backend
 *  - `apiCtx`: a raw APIRequestContext for fetch-by-shape calls
 *
 * `webServer` in playwright.config.ts already boots the backend before any
 * test runs, so we just construct the client here.
 */
export const test = base.extend<{
  api: ApiClient;
  apiCtx: APIRequestContext;
}>({
  api: async ({}, use) => {
    await use(new ApiClient(BACKEND_URL));
  },
  apiCtx: async ({ playwright }, use) => {
    const ctx = await playwright.request.newContext({ baseURL: BACKEND_URL });
    try {
      await use(ctx);
    } finally {
      await ctx.dispose();
    }
  },
});

export { expect, type Page } from '@playwright/test';
