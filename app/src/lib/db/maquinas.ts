import { supabase } from '../supabase';
import type { Maquina } from '../../types/database';

export interface ListMaquinasParams {
  search?: string;
  clienteId?: string;
  archivado?: boolean;
  conMantenimiento?: boolean;
  limit?: number;
  offset?: number;
}

export interface MaquinaWithCliente extends Maquina {
  cliente?: { id: string; razon_social: string; cif: string } | null;
}

export const listMaquinas = async (params: ListMaquinasParams = {}) => {
  let query = supabase
    .from('maquinas')
    .select('*, cliente:clientes(id, razon_social, cif)', { count: 'exact' });

  if (params.archivado !== undefined) query = query.eq('archivado', params.archivado);
  if (params.clienteId) query = query.eq('cliente_id', params.clienteId);
  if (params.conMantenimiento !== undefined)
    query = query.eq('tiene_mantenimiento', params.conMantenimiento);
  if (params.search) {
    const safe = params.search.replace(/[(),*]/g, '');
    const term = `%${safe}%`;
    query = query.or(
      `marca.ilike.${term},modelo.ilike.${term},numero_serie.ilike.${term},ubicacion.ilike.${term}`,
    );
  }

  query = query
    .order('marca', { ascending: true })
    .order('modelo', { ascending: true })
    .range(params.offset ?? 0, (params.offset ?? 0) + (params.limit ?? 49));

  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as MaquinaWithCliente[], total: count ?? 0 };
};

export const getMaquina = async (id: string) => {
  const { data, error } = await supabase
    .from('maquinas')
    .select('*, cliente:clientes(id, razon_social, cif)')
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as MaquinaWithCliente;
};

export type MaquinaInput = Omit<
  Maquina,
  'id' | 'org_id' | 'created_at' | 'updated_at' | 'created_by'
>;

export const createMaquina = async (input: MaquinaInput, orgId: string, userId: string) => {
  const { data, error } = await supabase
    .from('maquinas')
    .insert({ ...input, org_id: orgId, created_by: userId })
    .select()
    .single();
  if (error) throw error;
  return data as Maquina;
};

export const updateMaquina = async (id: string, patch: Partial<MaquinaInput>) => {
  const { data, error } = await supabase
    .from('maquinas')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Maquina;
};

export const archiveMaquina = async (id: string, archivado = true) => {
  const { error } = await supabase.from('maquinas').update({ archivado }).eq('id', id);
  if (error) throw error;
};

export const deleteMaquina = async (id: string) => {
  const { error } = await supabase.from('maquinas').delete().eq('id', id);
  if (error) throw error;
};
