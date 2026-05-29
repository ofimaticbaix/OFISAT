import { test, expect } from '@playwright/test';

/**
 * Smoke tests — verifican que la app está viva, sirve los assets sin 4xx/5xx,
 * y no lanza errores JS al cargar. Apuntan a la URL deployada por defecto.
 */
test.describe('smoke', () => {
  test('landing page redirects to /login and renders the form', async ({ page }) => {
    const jsErrors: string[] = [];
    page.on('pageerror', (err) => jsErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') jsErrors.push(msg.text());
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // Tras hydratación, RequireAuth redirige al login si no hay sesión.
    await expect(page).toHaveURL(/\/login$/);

    // El formulario de login renderiza
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(
      page.getByRole('button', { name: /entrar/i }),
    ).toBeVisible();

    // El botón muerto "¿La has olvidado?" fue eliminado
    await expect(page.getByText(/¿la has olvidado/i)).toHaveCount(0);

    // Cero errores JS críticos. Filtramos warnings de extensiones de browser.
    const realErrors = jsErrors.filter(
      (e) => !/extension|chrome-extension|favicon/i.test(e),
    );
    expect(realErrors, `JS errors: ${realErrors.join('\n')}`).toHaveLength(0);
  });

  test('main bundle and CSS load with HTTP 200', async ({ page }) => {
    const failed: string[] = [];
    page.on('response', (resp) => {
      const url = resp.url();
      if (
        (url.includes('/assets/') || url.endsWith('.js') || url.endsWith('.css')) &&
        resp.status() >= 400
      ) {
        failed.push(`${resp.status()} ${url}`);
      }
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');

    expect(failed, `Failed asset loads:\n${failed.join('\n')}`).toHaveLength(0);
  });

  test('PWA manifest is valid JSON and references real icon', async ({ page, request }) => {
    await page.goto('/');
    const manifestLink = await page
      .locator('link[rel="manifest"]')
      .first()
      .getAttribute('href');
    expect(manifestLink, 'manifest link in <head>').toBeTruthy();

    const manifestResp = await request.get(manifestLink!);
    expect(manifestResp.status()).toBe(200);
    const manifest = await manifestResp.json();
    expect(manifest.name).toBeTruthy();
    expect(Array.isArray(manifest.icons)).toBe(true);
    expect(manifest.icons.length).toBeGreaterThan(0);

    // Cada icono apunta a un asset que existe (200), no 404.
    for (const icon of manifest.icons) {
      const iconResp = await request.get(icon.src);
      expect(
        iconResp.status(),
        `icon ${icon.src} should return 200`,
      ).toBeLessThan(400);
    }
  });
});
