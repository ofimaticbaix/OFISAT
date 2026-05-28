import { supabase } from '../supabase';
import type { Cliente } from '../../types/database';

export interface ListClientesParams {
  search?: string;
  archivado?: boolean;
  limit?: number;
  offset?: number;
}

export const listClientes = async (params: ListClientesParams = {}) => {
  let query = supabase.from('clientes').select('*', { count: 'exact' });
  if (params.archivado !== undefined) query = query.eq('archivado', params.archivado);
  if (params.search) {
    // sanitize: PostgREST .or() interpola en string — quitamos chars que
    // permitirían inyectar predicados adicionales.
    const safe = params.search.replace(/[(),*]/g, '');
    query = query.or(`razon_social.ilike.%${safe}%,cif.ilike.%${safe}%`);
  }
  query = query
    .order('razon_social', { ascending: true })
    .range(params.offset ?? 0, (params.offset ?? 0) + (params.limit ?? 49));
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as Cliente[], total: count ?? 0 };
};

export const getCliente = async (id: string) => {
  const { data, error } = await supabase.from('clientes').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Cliente;
};

export type ClienteInput = Omit<
  Cliente,
  'id' | 'org_id' | 'created_at' | 'updated_at' | 'created_by'
>;

export const createCliente = async (input: ClienteInput, orgId: string, userId: string) => {
  const { data, error } = await supabase
    .from('clientes')
    .insert({ ...input, org_id: orgId, created_by: userId })
    .select()
    .single();
  if (error) throw error;
  return data as Cliente;
};

export const updateCliente = async (id: string, patch: Partial<ClienteInput>) => {
  const { data, error } = await supabase
    .from('clientes')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Cliente;
};

export const archiveCliente = async (id: string, archivado = true) => {
  const { error } = await supabase.from('clientes').update({ archivado }).eq('id', id);
  if (error) throw error;
};

export const deleteCliente = async (id: string) => {
  const { error } = await supabase.from('clientes').delete().eq('id', id);
  if (error) throw error;
};
