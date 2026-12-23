import { defineConfig, devices } from '@playwright/test';

// Runs against a real, already started stack (the API, a database and the site):
//   E2E_BASE_URL         the site (default http://localhost:8080, the CI stack)
//   E2E_API_URL          the API when it is not on the same origin (local development)
//   E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD   an Admin of that TEST stack: tests create and erase users
export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // The tests share one database and one rate limit per address
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:8080',
    // Locally, the Chrome already installed; in CI, the one Playwright installs
    channel: process.env['CI'] ? undefined : 'chrome',
    trace: 'retain-on-failure'
  }
});
