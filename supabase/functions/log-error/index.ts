// ─────────────────────────────────────────────────────────────
// Edge Function: log-error
//
// Sink para errores JS del frontend (window.onerror,
// unhandledrejection, ErrorBoundary). Acepta tanto peticiones
// autenticadas como anónimas (un error puede ocurrir antes de
// que el usuario inicie sesión).
//
// Body esperado:
//   { message, stack?, source?, url?, app_version?, request_id? }
//
// Si el caller está autenticado, se asocia user_id + email + org_id.
//
// Deploy:
//   supabase functions deploy log-error --project-ref vlnrgwelsjfemiamdatn
// ─────────────────────────────────────────────────────────────

// deno-lint-ignore-file no-explicit-any
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.57.4';
import { handlePreflight, json, makeLogger } from '../_shared/cors.ts';

interface LogErrorPayload {
  message?: string;
  stack?: string | null;
  source?: string | null;
  url?: string | null;
  app_version?: string | null;
  request_id?: string | null;
}

const FUNCTION_NAME = 'log-error';

// Rate-limit in-memory por cold start. Map<ip, { count, windowStart }>.
// 30 inserciones por minuto por IP — generoso para clientes legítimos
// (errores en bucle de render pueden dispararse antes de que el throttle
// del cliente actúe). Restablece automáticamente cada vez que la edge
// function se recicla, lo que es OK para early-stage.
const RATE_LIMIT_MAX = 30;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; windowStart: number }>();

const clientIp = (req: Request): string => {
  // En Supabase Edge Functions, x-forwarded-for es la cadena CDN.
  // El cliente real es el primero.
  const fwd = req.headers.get('x-forwarded-for') ?? '';
  return fwd.split(',')[0].trim() || 'unknown';
};

const checkRateLimit = (ip: string): boolean => {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now - bucket.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateBuckets.set(ip, { count: 1, windowStart: now });
    // Eviction simple para evitar crecer indefinido
    if (rateBuckets.size > 5000) {
      const cutoff = now - RATE_LIMIT_WINDOW_MS;
      for (const [k, v] of rateBuckets.entries()) {
        if (v.windowStart < cutoff) rateBuckets.delete(k);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_LIMIT_MAX) return false;
  bucket.count++;
  return true;
};

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return json(req, 405, { error: 'Method not allowed' });

  const requestId = req.headers.get('x-request-id') ?? crypto.randomUUID();
  const log = makeLogger(FUNCTION_NAME, requestId);

  const ip = clientIp(req);
  if (!checkRateLimit(ip)) {
    log.warn('rate limited', { ip });
    return json(req, 429, { error: 'Too many error reports, try later' });
  }

  let payload: LogErrorPayload;
  try {
    payload = (await req.json()) as LogErrorPayload;
  } catch {
    return json(req, 400, { error: 'Body JSON no válido' });
  }

  const message = payload.message?.toString().trim();
  if (!message || message.length === 0 || message.length > 5000) {
    return json(req, 400, { error: 'message requerido (1-5000 chars)' });
  }

  // Truncar stack a algo razonable. Cap servidor (20KB) además del cap
  // cliente (~10KB). Postgres text es ilimitado pero un stack absurdo
  // suele indicar spam o bucle infinito.
  const stack = payload.stack?.toString().slice(0, 20000) ?? null;
  const source = payload.source?.toString().slice(0, 100) ?? 'unknown';
  const url = payload.url?.toString().slice(0, 1000) ?? null;
  const appVersion = payload.app_version?.toString().slice(0, 50) ?? null;
  const userAgent = req.headers.get('user-agent')?.slice(0, 500) ?? null;
  const reqIdField = payload.request_id?.toString().slice(0, 36) ?? requestId;

  // Identidad opcional (no falla si no hay JWT válido).
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  if (!supabaseUrl || !serviceKey || !anonKey) {
    log.error('env vars missing');
    return json(req, 500, { error: 'Función mal configurada' });
  }

  let userId: string | null = null;
  let userEmail: string | null = null;
  let orgId: string | null = null;

  const authHeader = req.headers.get('Authorization') ?? '';
  if (authHeader.startsWith('Bearer ')) {
    try {
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData } = await userClient.auth.getUser();
      if (userData?.user) {
        userId = userData.user.id;
        userEmail = userData.user.email ?? null;
      }
    } catch (e) {
      log.warn('failed to read caller identity', { err: String(e) });
      // No abortar: queremos registrar el error igualmente.
    }
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Si tenemos user, buscar su org_id (best-effort).
  if (userId) {
    const { data: prof } = await admin
      .from('profiles')
      .select('org_id')
      .eq('id', userId)
      .maybeSingle();
    orgId = (prof as any)?.org_id ?? null;
  }

  const { error: insertErr } = await admin.from('error_logs').insert({
    user_id: userId,
    org_id: orgId,
    user_email: userEmail,
    message,
    stack,
    source,
    url,
    user_agent: userAgent,
    request_id: reqIdField,
    app_version: appVersion,
  });

  if (insertErr) {
    log.error('insert failed', { code: insertErr.code, message: insertErr.message });
    return json(req, 500, { error: 'No se pudo registrar el error' });
  }

  log.info('logged', { source, url });
  return json(req, 200, { ok: true, request_id: reqIdField });
});
