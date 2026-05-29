import { test, expect } from '@playwright/test';

/**
 * Test del endpoint /health (Edge Function de Supabase).
 *
 * Solo corre si el usuario ha configurado HEALTH_URL (porque la URL del
 * proyecto Supabase no es secret pero tampoco quiero hardcodearla en el
 * test). En CI: setear `HEALTH_URL` como secret de GitHub Actions.
 */
const HEALTH_URL =
  process.env.HEALTH_URL ??
  'https://vlnrgwelsjfemiamdatn.supabase.co/functions/v1/health';

/**
 * Por defecto este test FALLA si la función no está deployada — eso es
 * el comportamiento correcto en CI porque significa una regresión real.
 *
 * Escape hatch para entornos donde la función NO debería estar deployada
 * (PRs en development antes de release, smoke local sin Supabase):
 *   HEALTH_OPTIONAL=1 npx playwright test health.spec
 */
const HEALTH_OPTIONAL = process.env.HEALTH_OPTIONAL === '1';

test.describe('health endpoint', () => {
  test('returns ok when DB is healthy', async ({ request }) => {
    const resp = await request.get(HEALTH_URL);

    if (resp.status() === 404 && HEALTH_OPTIONAL) {
      test.skip(true, 'HEALTH_OPTIONAL=1 y la función no está deployada');
    }

    expect(
      resp.status(),
      `Expected 200, got ${resp.status()}: ${await resp.text().catch(() => '<unparseable>')}`,
    ).toBe(200);

    const body = await resp.json();
    expect(body.ok).toBe(true);
    expect(body.db).toBe('ok');
    expect(typeof body.latency_ms).toBe('number');
    expect(body.latency_ms).toBeGreaterThanOrEqual(0);
    expect(body.latency_ms).toBeLessThan(5000);
    expect(body.timestamp).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  test('sets Cache-Control no-store', async ({ request }) => {
    const resp = await request.get(HEALTH_URL);
    if (resp.status() === 404 && HEALTH_OPTIONAL) {
      test.skip(true, 'HEALTH_OPTIONAL=1 y la función no está deployada');
    }
    expect(resp.status()).toBe(200);
    const cacheControl = resp.headers()['cache-control'] ?? '';
    expect(cacheControl).toMatch(/no-store|no-cache/);
  });
});
