import { supabase } from '../supabase';

export interface FirstRunState {
  hasClientes: boolean;
  hasMaquinas: boolean;
  hasAvisos: boolean;
  hasTeam: boolean; // más de un miembro en profiles
  loading: boolean;
}

/**
 * Hace 4 conteos en paralelo con head=true (devuelven 0 bytes, solo el count).
 * Es la forma más barata de saber si una tabla tiene datos sin descargar filas.
 */
export const loadFirstRunState = async (): Promise<Omit<FirstRunState, 'loading'>> => {
  const [clientes, maquinas, avisos, profiles] = await Promise.all([
    supabase.from('clientes').select('id', { count: 'exact', head: true }),
    supabase.from('maquinas').select('id', { count: 'exact', head: true }),
    supabase.from('avisos').select('id', { count: 'exact', head: true }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
  ]);
  return {
    hasClientes: (clientes.count ?? 0) > 0,
    hasMaquinas: (maquinas.count ?? 0) > 0,
    hasAvisos: (avisos.count ?? 0) > 0,
    hasTeam: (profiles.count ?? 0) > 1,
  };
};
