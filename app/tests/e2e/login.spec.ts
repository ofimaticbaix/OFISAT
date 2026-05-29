import { test, expect } from '@playwright/test';

/**
 * Login form: comportamiento sin auth real.
 * Verifica que el formulario funciona y muestra error con creds inválidas.
 * NO usa credenciales reales — sólo intentos que sabemos fallarán.
 */
test.describe('login form', () => {
  test('email and password fields exist + button enabled', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    const button = page.getByRole('button', { name: /entrar/i });
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
  });

  test('invalid credentials show error message', async ({ page }) => {
    await page.goto('/login');
    await page.locator('input[type="email"]').fill('notavaliduser@ofisat-e2e-test.invalid');
    await page.locator('input[type="password"]').fill('definitely-wrong-password-1234');
    await page.getByRole('button', { name: /entrar/i }).click();

    // 1) Sigue en /login (no fue redirigido a área autenticada).
    await expect(page).toHaveURL(/\/login$/, { timeout: 6000 });

    // 2) Aparece un mensaje de error visible. Supabase devuelve
    // "Invalid login credentials" en inglés; algunas localizaciones lo
    // traducen. Probamos varios patrones.
    const errorPatterns =
      /(invalid (login )?credentials|credenciales (inv[aá]lidas|incorrectas)|email o contrase[ñn]a)/i;
    await expect(page.getByText(errorPatterns).first()).toBeVisible({
      timeout: 8000,
    });
  });

  test('email field has correct autocomplete + placeholder', async ({ page }) => {
    await page.goto('/login');
    const email = page.locator('input[type="email"]');
    await expect(email).toHaveAttribute('autocomplete', 'email');
    const placeholder = await email.getAttribute('placeholder');
    expect(placeholder).toBeTruthy();
  });
});
