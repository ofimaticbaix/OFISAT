import { supabase } from './supabase';

const APP_VERSION = '0.1.0';

// Throttle simple para evitar tormenta de logs (mismo msg en bucle).
const recentMessages = new Map<string, number>();
const THROTTLE_WINDOW_MS = 30_000;
const MAX_RECENT = 50;

const shouldThrottle = (key: string): boolean => {
  const now = Date.now();
  for (const [k, ts] of recentMessages.entries()) {
    if (now - ts > THROTTLE_WINDOW_MS) recentMessages.delete(k);
  }
  if (recentMessages.has(key)) return true;
  recentMessages.set(key, now);
  // Cap del Map
  if (recentMessages.size > MAX_RECENT) {
    const firstKey = recentMessages.keys().next().value;
    if (firstKey) recentMessages.delete(firstKey);
  }
  return false;
};

interface ReportOpts {
  source: 'window.onerror' | 'unhandledrejection' | 'react-boundary' | 'manual';
  stack?: string | null;
  /** Si está disponible, override de la URL detectada. */
  url?: string;
}

/**
 * Envía un error al sink de Supabase Edge Function `log-error`.
 * Falla silenciosamente — un error en el sink no debe causar otro error.
 * Throttles para no spammear con el mismo mensaje.
 */
export const reportError = async (
  errorOrMessage: unknown,
  opts: ReportOpts,
): Promise<void> => {
  try {
    const message =
      errorOrMessage instanceof Error
        ? errorOrMessage.message
        : typeof errorOrMessage === 'string'
          ? errorOrMessage
          : JSON.stringify(errorOrMessage);

    if (!message || message.length === 0) return;

    const throttleKey = `${opts.source}:${message.slice(0, 200)}`;
    if (shouldThrottle(throttleKey)) return;

    const stack =
      opts.stack ?? (errorOrMessage instanceof Error ? errorOrMessage.stack : null);

    // Llamada directa via fetch (NO supabase.functions.invoke) para que
    // el cuerpo del error no dependa del SDK de Supabase — si el SDK
    // mismo es quien crashea, igual queremos reportarlo.
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
    if (!supabaseUrl || !anonKey) return; // demo mode o env mal: no hay sink

    const session = (await supabase.auth.getSession()).data.session;
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      apikey: anonKey,
      'x-request-id': crypto.randomUUID(),
    };
    if (session?.access_token) {
      headers.Authorization = `Bearer ${session.access_token}`;
    }

    void fetch(`${supabaseUrl}/functions/v1/log-error`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message: message.slice(0, 5000),
        stack: stack ? stack.toString().slice(0, 20000) : null,
        source: opts.source,
        url: opts.url ?? window.location.href,
        app_version: APP_VERSION,
      }),
      keepalive: true, // Sobrevive a unload de la página
    }).catch(() => {
      // ignore — sink down no debe romper la app
    });
  } catch {
    // ignore — defensiva total
  }
};

/**
 * Instala handlers globales window.onerror + unhandledrejection.
 * Llamar UNA sola vez en main.tsx al arrancar la app.
 */
export const installGlobalErrorHandlers = (): void => {
  if (typeof window === 'undefined') return;
  if ((window as { __ofisatErrorHandlersInstalled?: boolean }).__ofisatErrorHandlersInstalled) {
    return;
  }
  (window as { __ofisatErrorHandlersInstalled?: boolean }).__ofisatErrorHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    void reportError(event.error ?? event.message, {
      source: 'window.onerror',
      url: event.filename,
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    void reportError(event.reason, { source: 'unhandledrejection' });
  });
};
