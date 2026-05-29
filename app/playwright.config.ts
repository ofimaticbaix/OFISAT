import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config — tests E2E mínimos.
 *
 * Apuntan por defecto a la prod desplegada: rápido, sin necesidad de
 * arrancar `npm run dev` ni mantener una BD de tests. Para correrlos
 * contra local: `PLAYWRIGHT_BASE_URL=http://localhost:5173 npx playwright test`.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',

  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'https://ofisat.vercel.app',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 14'] } },
  ],
});
