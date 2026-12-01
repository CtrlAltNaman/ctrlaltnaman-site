import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the built site (`npm run build` first).
// Locally they use the installed Microsoft Edge; CI installs Chromium instead.
const channel = process.env.CI ? undefined : 'msedge';
const PORT = 4321;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  // Each worker runs a browser. One worker locally keeps memory use low on a busy laptop.
  workers: process.env.CI ? 2 : 1,
  // Generous locally: page loads slow down a lot when the laptop is low on memory.
  timeout: process.env.CI ? 30_000 : 60_000,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel, viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: `npm run preview --workspace=apps/web -- --port ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
