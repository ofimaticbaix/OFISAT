import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Organization, Profile } from '../types/database';
import { DEMO_MODE, demoOrg, demoProfile } from '../lib/demo';

interface AuthState {
  initialized: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  organization: Organization | null;
  /** True si el caller es superadmin de OFISAT (no admin de su org). */
  isSuperadmin: boolean;
  setSessionUser: (session: Session | null) => void;
  setProfileAndOrg: (profile: Profile | null, org: Organization | null) => void;
  setIsSuperadmin: (v: boolean) => void;
  setInitialized: () => void;
  signInWithPassword: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  isRole: (...roles: Profile['role'][]) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  loading: true,
  session: null,
  user: null,
  profile: null,
  organization: null,
  isSuperadmin: false,

  setSessionUser: (session) => set({ session, user: session?.user ?? null }),
  setProfileAndOrg: (profile, organization) => set({ profile, organization }),
  setIsSuperadmin: (v) => set({ isSuperadmin: v }),
  setInitialized: () => set({ initialized: true, loading: false }),

  signInWithPassword: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null, profile: null, organization: null, isSuperadmin: false });
  },

  isRole: (...roles) => {
    const role = get().profile?.role;
    return role ? roles.includes(role) : false;
  },
}));

// ── Carga profile + org del usuario logueado ─────────────────────
const loadProfileAndOrg = async (userId: string) => {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (profileError || !profile) {
    console.error('[OFISAT] No se pudo cargar profile:', profileError?.message, profileError);
    useAuthStore.getState().setProfileAndOrg(null, null);
    return;
  }
  const { data: org, error: orgError } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', (profile as Profile).org_id)
    .single();
  if (orgError) {
    console.error('[OFISAT] No se pudo cargar organization:', orgError.message);
  }
  useAuthStore.getState().setProfileAndOrg(profile as Profile, (org ?? null) as Organization | null);

  // Cargar flag isSuperadmin (operador interno de OFISAT).
  // Llama a la función SQL is_superadmin() — silenciosa si falla (false por defecto).
  try {
    const { data: superFlag, error: rpcErr } = await supabase.rpc('is_superadmin');
    if (rpcErr) {
      // Si la función aún no está aplicada en BD (migración 0017 no ejecutada),
      // Supabase responde 404. Logueamos warn para que sea fácil de debugear.
      console.warn(
        '[OFISAT] is_superadmin() no disponible — ¿migración 0017 aplicada?',
        rpcErr.message,
      );
    }
    useAuthStore.getState().setIsSuperadmin(superFlag === true);
  } catch (e) {
    console.warn('[OFISAT] is_superadmin() crash:', e);
    useAuthStore.getState().setIsSuperadmin(false);
  }
};

// ── Inicialización a nivel de módulo (NO dentro de React) ────────
// Se ejecuta una sola vez al cargar el bundle. Usamos `window` como
// guard para sobrevivir al HMR de Vite (el módulo se recarga pero
// window persiste, así no registramos N listeners de auth).
const bootstrap = async () => {
  type W = Window & { __ofisatAuthBootstrapped?: boolean };
  const w = window as W;
  if (w.__ofisatAuthBootstrapped) return;
  w.__ofisatAuthBootstrapped = true;

  if (DEMO_MODE) {
    const fakeSession = { user: { id: demoProfile.id, email: demoProfile.email } } as unknown as Session;
    useAuthStore.setState({
      session: fakeSession,
      user: fakeSession.user as User,
      profile: demoProfile,
      organization: demoOrg,
      initialized: true,
      loading: false,
    });
    return;
  }

  // Hidratar sesión inicial
  const { data } = await supabase.auth.getSession();
  if (data.session?.user) {
    useAuthStore.getState().setSessionUser(data.session);
    await loadProfileAndOrg(data.session.user.id);
  }
  useAuthStore.getState().setInitialized();

  // Escuchar cambios futuros (login, logout, refresh token)
  supabase.auth.onAuthStateChange(async (_event, session) => {
    useAuthStore.getState().setSessionUser(session);
    if (session?.user) {
      await loadProfileAndOrg(session.user.id);
    } else {
      useAuthStore.getState().setProfileAndOrg(null, null);
      useAuthStore.getState().setIsSuperadmin(false);
    }
  });
};

// Lanza el bootstrap al cargar el módulo (en el navegador)
if (typeof window !== 'undefined') {
  void bootstrap();
}
