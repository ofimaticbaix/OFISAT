import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEMO_MODE } from './demo';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

let cached: SupabaseClient | null = null;

const buildStub = (): SupabaseClient => {
  // En modo demo o cuando faltan credenciales, devolvemos un stub que no
  // crashea al importar el módulo. Las llamadas a la red simplemente fallan.
  return {
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signInWithPassword: async () => ({
        data: { user: null, session: null },
        error: { message: 'Modo demo: configura Supabase para iniciar sesión real.' },
      }),
      signOut: async () => ({ error: null }),
    },
    from: () => ({
      select: () => ({ eq: () => ({ single: async () => ({ data: null, error: null }) }) }),
    }),
  } as unknown as SupabaseClient;
};

const buildClient = (): SupabaseClient => {
  if (DEMO_MODE || !supabaseUrl || !supabaseAnonKey) {
    if (!DEMO_MODE) {
      console.warn(
        '[OFISAT] Falta VITE_SUPABASE_URL o VITE_SUPABASE_ANON_KEY. Usando stub. Crea .env basado en .env.example.'
      );
    }
    return buildStub();
  }
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
    // Realtime no se usa en la app; bajamos el throttle al mínimo
    // para que el cliente no abra websockets ni reintente conexiones.
    realtime: {
      params: { eventsPerSecond: 0 },
    },
    global: {
      headers: { 'x-client-info': 'ofisat-web' },
    },
  });
};

export const supabase: SupabaseClient = (cached ??= buildClient());
