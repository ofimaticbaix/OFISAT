import { test, expect } from '@playwright/test';

/**
 * Verifica que los assets se sirven con cache headers correctos
 * (configurados en vercel.json):
 *   /assets/* → immutable + max-age 1 año
 *   /sw.js → max-age 0
 */
test.describe('cache headers', () => {
  test('static assets have immutable cache', async ({ page, request }) => {
    await page.goto('/');
    // Encuentra el primer asset bundleado
    const assetUrls: string[] = [];
    page.on('response', (resp) => {
      if (resp.url().includes('/assets/') && resp.url().endsWith('.js')) {
        assetUrls.push(resp.url());
      }
    });
    await page.reload();
    await page.waitForLoadState('networkidle');

    if (assetUrls.length === 0) {
      // En SPA con HMR puede no haber assets visibles. Saltamos suave.
      test.skip(true, 'No bundled assets found on this page');
    }

    const headResp = await request.get(assetUrls[0]);
    const cacheControl = headResp.headers()['cache-control'] ?? '';
    expect(
      /immutable/i.test(cacheControl) || /max-age=\d{7,}/.test(cacheControl),
      `Expected immutable cache header, got: ${cacheControl}`,
    ).toBe(true);
  });

  test('service worker has no-cache', async ({ request }) => {
    const swResp = await request.get('/sw.js');
    // sw.js puede no existir en preview deploys
    if (swResp.status() === 404) {
      test.skip(true, '/sw.js not present in this build');
    }
    const cacheControl = swResp.headers()['cache-control'] ?? '';
    expect(
      /max-age=0/.test(cacheControl) || /no-cache/.test(cacheControl),
      `Expected no-cache for /sw.js, got: ${cacheControl}`,
    ).toBe(true);
  });
});
