// Helper compartido para CORS + json responses en Edge Functions.
//
// Reduce duplicación entre invite-user, create-org, log-error, health.

export const ALLOWED_ORIGINS = new Set([
  'https://ofisat.vercel.app',
  'http://localhost:5173',
  'http://localhost:4173',
]);

export const corsHeaders = (origin: string): Record<string, string> => ({
  'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin)
    ? origin
    : 'https://ofisat.vercel.app',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-request-id',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  Vary: 'Origin',
});

export const json = (req: Request, status: number, body: unknown): Response => {
  const origin = req.headers.get('Origin') ?? '';
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'content-type': 'application/json' },
  });
};

export const handlePreflight = (req: Request): Response | null => {
  if (req.method !== 'OPTIONS') return null;
  const origin = req.headers.get('Origin') ?? '';
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
};

/**
 * Logger estructurado: prefija cada línea con [function:requestId] y
 * serializa el extra como JSON. Facilita grep + correlación en
 * Supabase Edge Function logs.
 */
export const makeLogger = (functionName: string, requestId: string) => {
  const prefix = `[${functionName}:${requestId}]`;
  return {
    info: (msg: string, extra?: Record<string, unknown>) =>
      console.log(prefix, msg, extra ? JSON.stringify(extra) : ''),
    warn: (msg: string, extra?: Record<string, unknown>) =>
      console.warn(prefix, msg, extra ? JSON.stringify(extra) : ''),
    error: (msg: string, extra?: Record<string, unknown>) =>
      console.error(prefix, msg, extra ? JSON.stringify(extra) : ''),
  };
};
