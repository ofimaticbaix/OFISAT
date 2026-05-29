import { test, expect } from '@playwright/test';

/**
 * Verifica que las rutas privadas redirigen a /login cuando no hay sesión.
 * No usa credenciales — solo confirma que las guards funcionan.
 */
test.describe('auth guards', () => {
  const PRIVATE_ROUTES = [
    '/dashboard',
    '/avisos',
    '/clientes',
    '/maquinas',
    '/facturas',
    '/dispatch',
    '/tecnicos',
    '/configuracion',
    '/admin/onboarding',
    '/perfil',
    '/mi-agenda',
  ];

  for (const route of PRIVATE_ROUTES) {
    test(`${route} redirects unauthenticated visitor to /login`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await expect(page).toHaveURL(/\/login$/);
    });
  }
});
