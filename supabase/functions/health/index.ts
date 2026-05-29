// ─────────────────────────────────────────────────────────────
// Edge Function: health
//
// Endpoint público de salud para monitoring externo (UptimeRobot,
// Vercel Monitoring, BetterStack, etc.). Sin auth.
//
// Responde:
//   200 { ok: true, db: 'ok', timestamp, version }   — todo OK
//   503 { ok: false, db: 'down'|'error', error }     — DB no responde
//
// Deploy:
//   supabase functions deploy health --project-ref vlnrgwelsjfemiamdatn \
//     --no-verify-jwt
// ─────────────────────────────────────────────────────────────

import { handlePreflight, json } from '../_shared/cors.ts';

const APP_VERSION = '0.1.0';

// Health endpoint NUNCA debe ser cacheado por CDNs/proxies/UptimeRobot —
// queremos el estado real en cada petición.
const NO_STORE = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

const jsonNoStore = (req: Request, status: number, body: unknown): Response => {
  const r = json(req, status, body);
  Object.entries(NO_STORE).forEach(([k, v]) => r.headers.set(k, v));
  return r;
};

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'GET') return jsonNoStore(req, 405, { error: 'Use GET' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!supabaseUrl || !serviceKey) {
    return jsonNoStore(req, 503, {
      ok: false,
      db: 'misconfigured',
      timestamp: new Date().toISOString(),
    });
  }

  const startedAt = performance.now();
  try {
    // HEAD a `/rest/v1/` con service_role: PostgREST responde 200 con
    // su OpenAPI summary si está vivo, sin tocar ninguna tabla ni RLS.
    // Bypasses cualquier permiso a tabla concreta.
    const resp = await fetch(`${supabaseUrl}/rest/v1/`, {
      method: 'GET',
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    });
    const latencyMs = Math.round(performance.now() - startedAt);

    if (!resp.ok) {
      return jsonNoStore(req, 503, {
        ok: false,
        db: 'error',
        error: `postgrest ${resp.status}`,
        latency_ms: latencyMs,
        timestamp: new Date().toISOString(),
        version: APP_VERSION,
      });
    }
    // Drena el body para que la conexión se libere correctamente.
    await resp.text();
    return jsonNoStore(req, 200, {
      ok: true,
      db: 'ok',
      latency_ms: latencyMs,
      timestamp: new Date().toISOString(),
      version: APP_VERSION,
    });
  } catch (e) {
    const latencyMs = Math.round(performance.now() - startedAt);
    return jsonNoStore(req, 503, {
      ok: false,
      db: 'down',
      error: e instanceof Error ? e.message : String(e),
      latency_ms: latencyMs,
      timestamp: new Date().toISOString(),
      version: APP_VERSION,
    });
  }
});
