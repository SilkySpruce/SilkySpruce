import { test as base, expect } from '@playwright/test';

const pageErrorsMap = new WeakMap<object, string[]>();
const consoleErrorsMap = new WeakMap<object, string[]>();

export const test = base;

test.beforeEach(async ({ page }) => {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  pageErrorsMap.set(page, pageErrors);
  consoleErrorsMap.set(page, consoleErrors);

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  // Capture exact URL + status for any failed network resource (404 / 400 / 500)
  page.on('response', (response) => {
    const status = response.status();
    const url = response.url();
    if (status >= 400 && !url.includes('favicon.ico') && !url.includes('vercel')) {
      consoleErrors.push(`HTTP ${status} on ${url}`);
    }
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      if (
        !text.includes('favicon.ico') &&
        !text.includes('vercel') &&
        !text.startsWith('Failed to load resource:')
      ) {
        consoleErrors.push(text);
      }
    }
  });
});

test.afterEach(async ({ page }) => {
  const pageErrors = pageErrorsMap.get(page) ?? [];
  const consoleErrors = consoleErrorsMap.get(page) ?? [];

  expect(pageErrors, `Uncaught page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  expect(consoleErrors, `Broken assets / Console errors:\n${consoleErrors.join('\n')}`).toEqual([]);
});

export { expect };