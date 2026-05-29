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

// Cap combinado de payload para evitar problemas con keepalive (cap 64KB
// total por página) y con sendBeacon (cap 64KB también). 10KB combinado
// deja margen para concurrencia.
const MAX_MESSAGE_LEN = 2_000;
const MAX_STACK_LEN = 8_000;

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

    // Caps agresivos para que el payload total quepa en el límite de
    // keepalive (64KB) incluso con varios errores en flight a la vez.
    const body = JSON.stringify({
      message: message.slice(0, MAX_MESSAGE_LEN),
      stack: stack ? stack.toString().slice(0, MAX_STACK_LEN) : null,
      source: opts.source,
      url: (opts.url ?? window.location.href).slice(0, 1000),
      app_version: APP_VERSION,
    });

    // keepalive solo cuando el documento podría descargarse. En el camino
    // habitual usamos fetch normal — más fiable para errores en runtime.
    const isUnloading =
      typeof document !== 'undefined' &&
      (document.visibilityState === 'hidden' || document.hidden);

    void fetch(`${supabaseUrl}/functions/v1/log-error`, {
      method: 'POST',
      headers,
      body,
      keepalive: isUnloading,
    }).catch(() => {
      // ignore — sink down no debe romper la app
    });
  } catch {
    // ignore — defensiva total
  }
};

interface OfisatGlobals {
  __ofisatErrorHandlersInstalled?: boolean;
}

/**
 * Instala handlers globales 'error' + 'unhandledrejection'.
 * Llamar UNA sola vez en main.tsx al arrancar la app.
 *
 * Setea `window.__ofisatErrorHandlersInstalled = true` para que sea
 * observable desde tests (Playwright) y devtools — no afecta el guard
 * interno.
 */
export const installGlobalErrorHandlers = (): void => {
  if (typeof window === 'undefined') return;
  const g = window as OfisatGlobals;
  if (g.__ofisatErrorHandlersInstalled) return;
  g.__ofisatErrorHandlersInstalled = true;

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
