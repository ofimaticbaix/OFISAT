import { supabase } from '../supabase';
import type { Profile, Role } from '../../types/database';

export interface ListProfilesParams {
  search?: string;
  role?: Role | 'all';
  activo?: boolean;
}

export const listProfiles = async (params: ListProfilesParams = {}) => {
  let query = supabase.from('profiles').select('*');
  if (params.role && params.role !== 'all') query = query.eq('role', params.role);
  if (params.activo !== undefined) query = query.eq('activo', params.activo);
  if (params.search) {
    // sanitize: PostgREST .or() interpola en string — quitamos los chars que
    // permitirían inyectar predicados adicionales.
    const safe = params.search.replace(/[(),*]/g, '');
    query = query.or(
      `nombre.ilike.%${safe}%,apellidos.ilike.%${safe}%,email.ilike.%${safe}%`,
    );
  }
  query = query.order('nombre').limit(200);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Profile[];
};

export const getProfile = async (id: string) => {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Profile;
};

export const updateProfile = async (
  id: string,
  patch: Partial<Pick<Profile, 'nombre' | 'apellidos' | 'telefono' | 'role' | 'activo' | 'avatar_url'>>
) => {
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Profile;
};

export const listTecnicos = async () => {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .in('role', ['tecnico', 'supervisor'])
    .eq('activo', true)
    .order('nombre');
  if (error) throw error;
  return (data ?? []) as Profile[];
};
