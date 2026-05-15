import type { Organization, Profile } from '../types/database';

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true';

export const demoOrg: Organization = {
  id: 'demo-org',
  slug: 'demo',
  name: 'Demo Servicios Técnicos S.L.',
  cif: 'B12345678',
  plan: 'trial',
  trial_ends_at: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

export const demoProfile: Profile = {
  id: 'demo-user',
  org_id: 'demo-org',
  email: 'demo@ofisat.com',
  nombre: 'Alex',
  apellidos: 'Demo',
  telefono: null,
  role: 'admin',
  activo: true,
  avatar_url: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
