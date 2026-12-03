import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

// Load local .env.local so test credentials & Supabase URLs are available
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const isLocal = !process.env.PLAYWRIGHT_BASE_URL;

export default defineConfig({
  testDir: './tests/e2e',
  /* Comprehensive suite: give multi-step Supabase & checkout flows generous time */
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  /* Run sequentially to prevent cart/stock race conditions on shared test products */
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  /* Test both Desktop and Mobile layouts (catches mobile-only crashes like ProductClient) */
  projects: [
    {
      name: 'Desktop Chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'Mobile Chromium',
      use: {
        ...devices['iPhone 13'],
        defaultBrowserType: 'chromium',
      },
    },
  ],

  /* Automatically build and start the production server when testing locally */
  webServer: isLocal
    ? {
        command: 'npm run build && npm run start',
        url: 'http://localhost:3000',
        reuseExistingServer: !process.env.CI,
        timeout: 180_000,
        stdout: 'ignore',
        stderr: 'ignore',
        env: {
          NEXT_PUBLIC_SIMULATE_PAYMENTS: 'true',
        },
      }
    : undefined,
});