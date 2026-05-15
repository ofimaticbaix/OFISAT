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
  init: () => Promise<void>;
  loadProfileAndOrg: (userId: string) => Promise<void>;
  signInWithPassword: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  isRole: (...roles: Profile['role'][]) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  initialized: false,
  loading: false,
  session: null,
  user: null,
  profile: null,
  organization: null,

  init: async () => {
    if (get().initialized) return;
    set({ loading: true });

    if (DEMO_MODE) {
      set({
        session: { user: { id: demoProfile.id, email: demoProfile.email } } as unknown as Session,
        user: { id: demoProfile.id, email: demoProfile.email } as unknown as User,
        profile: demoProfile,
        organization: demoOrg,
        initialized: true,
        loading: false,
      });
      return;
    }

    const { data } = await supabase.auth.getSession();
    if (data.session?.user) {
      set({ session: data.session, user: data.session.user });
      await get().loadProfileAndOrg(data.session.user.id);
    }
    supabase.auth.onAuthStateChange(async (_event, session) => {
      set({ session, user: session?.user ?? null });
      if (session?.user) {
        await get().loadProfileAndOrg(session.user.id);
      } else {
        set({ profile: null, organization: null });
      }
    });
    set({ initialized: true, loading: false });
  },

  loadProfileAndOrg: async (userId: string) => {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (profileError || !profile) {
      set({ profile: null, organization: null });
      return;
    }
    const { data: org } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', profile.org_id)
      .single();
    set({ profile: profile as Profile, organization: (org ?? null) as Organization | null });
  },

  signInWithPassword: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    return {};
  },

  signOut: async () => {
    await supabase.auth.signOut();
    set({ session: null, user: null, profile: null, organization: null });
  },

  isRole: (...roles) => {
    const role = get().profile?.role;
    return role ? roles.includes(role) : false;
  },
}));
