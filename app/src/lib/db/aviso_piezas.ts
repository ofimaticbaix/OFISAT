import { supabase } from '../supabase';
import type { AvisoPieza } from '../../types/database';

// Spare parts (piezas) used in an aviso intervention.
// Pattern mirrors avisos.ts list/add/delete helpers for aviso_lineas.
// Piezas are structured records for audit only — billing lives in aviso_lineas.

// PostgREST schema-not-found cache miss. Lo emite cuando la tabla no
// existe en la BD pero la rest sí está accesible — típicamente durante
// la ventana entre desplegar el FE y aplicar la migración. Tratarlo
// como "lista vacía" evita romper AvisoDetalle entero por una sección
// que aún no tiene tabla.
const PGRST_TABLE_NOT_FOUND = 'PGRST205';

export const listPiezasAviso = async (avisoId: string): Promise<AvisoPieza[]> => {
  const { data, error } = await supabase
    .from('aviso_piezas')
    .select('*')
    .eq('aviso_id', avisoId)
    .order('orden', { ascending: true });
  if (error) {
    if (error.code === PGRST_TABLE_NOT_FOUND) return [];
    throw error;
  }
  return (data ?? []) as AvisoPieza[];
};

export const addPiezaAviso = async (
  pieza: Omit<AvisoPieza, 'id' | 'created_at' | 'updated_at' | 'org_id'>,
  orgId: string
): Promise<AvisoPieza> => {
  const { data, error } = await supabase
    .from('aviso_piezas')
    .insert({ ...pieza, org_id: orgId })
    .select()
    .single();
  if (error) throw error;
  return data as AvisoPieza;
};

export const updatePiezaAviso = async (
  id: string,
  patch: Partial<AvisoPieza>
): Promise<AvisoPieza> => {
  const { data, error } = await supabase
    .from('aviso_piezas')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as AvisoPieza;
};

export const deletePiezaAviso = async (id: string): Promise<void> => {
  const { error } = await supabase.from('aviso_piezas').delete().eq('id', id);
  if (error) throw error;
};
