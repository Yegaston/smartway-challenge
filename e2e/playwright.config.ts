import { defineConfig, devices } from '@playwright/test';

const PORT_BACKEND = 3001;
const PORT_FRONTEND = 3000;
const BACKEND_URL = `http://localhost:${PORT_BACKEND}/api`;
const FRONTEND_URL = `http://localhost:${PORT_FRONTEND}`;
const IS_CI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  testIgnore: ['**/fixtures/**', '**/utils/**', '**/pages/**'],
  fullyParallel: false,
  workers: 1,
  retries: IS_CI ? 2 : 0,
  timeout: 60_000,
  expect: {
    timeout: 5_000,
  },
  reporter: IS_CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: './global-setup.ts',
  use: {
    baseURL: FRONTEND_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 20_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      // The backend's `start:dev` (nest start --watch) is currently
      // unreliable in this monorepo — its incremental compilation can race
      // the start of `node dist/main`. We sidestep the issue by building
      // once and running the production-style entry point. The build is
      // cached in `backend/dist/`, so subsequent runs are fast.
      command: 'cd ../backend && npm run build && node dist/main.js',
      url: `${BACKEND_URL}/health`,
      reuseExistingServer: !IS_CI,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        PORT: String(PORT_BACKEND),
      },
    },
    {
      command: 'cd ../frontend && npm run dev',
      url: FRONTEND_URL,
      reuseExistingServer: !IS_CI,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: {
        PORT: String(PORT_FRONTEND),
      },
    },
  ],
});
