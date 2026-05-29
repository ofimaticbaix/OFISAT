import { supabase } from '../supabase';
import type {
  Aviso,
  AvisoEstado,
  AvisoLinea,
  AvisoModalidad,
  AvisoPrioridad,
  AvisoTipo,
} from '../../types/database';

export type { AvisoModalidad };

export interface ListAvisosParams {
  estado?: AvisoEstado | 'all';
  prioridad?: AvisoPrioridad | 'all';
  modalidad?: AvisoModalidad | 'all';
  tecnicoId?: string | 'all';
  clienteId?: string;
  desde?: string;
  hasta?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface AvisoWithRelations extends Aviso {
  cliente?: { id: string; razon_social: string; cif: string | null } | null;
  tecnico_principal?: { id: string; nombre: string; apellidos: string | null } | null;
  tecnico_secundario?: { id: string; nombre: string; apellidos: string | null } | null;
  maquina?: {
    id: string;
    marca: string;
    modelo: string;
    numero_serie: string | null;
    ubicacion: string | null;
  } | null;
}

export const listAvisos = async (params: ListAvisosParams = {}) => {
  let query = supabase
    .from('avisos')
    .select(
      `*,
       cliente:clientes(id, razon_social, cif),
       tecnico_principal:profiles!avisos_tecnico_id_principal_fkey(id, nombre, apellidos),
       tecnico_secundario:profiles!avisos_tecnico_id_secundario_fkey(id, nombre, apellidos)`,
      { count: 'exact' }
    );
  if (params.estado && params.estado !== 'all') query = query.eq('estado', params.estado);
  if (params.prioridad && params.prioridad !== 'all') query = query.eq('prioridad', params.prioridad);
  if (params.modalidad && params.modalidad !== 'all') query = query.eq('modalidad', params.modalidad);
  if (params.tecnicoId && params.tecnicoId !== 'all') query = query.eq('tecnico_id_principal', params.tecnicoId);
  if (params.clienteId) query = query.eq('cliente_id', params.clienteId);
  if (params.desde) query = query.gte('fecha_prevista', params.desde);
  if (params.hasta) query = query.lte('fecha_prevista', params.hasta);
  if (params.search) query = query.ilike('descripcion', `%${params.search}%`);
  query = query.order('fecha_prevista', { ascending: false, nullsFirst: false }).range(
    params.offset ?? 0,
    (params.offset ?? 0) + (params.limit ?? 49)
  );
  const { data, error, count } = await query;
  if (error) throw error;
  return { rows: (data ?? []) as AvisoWithRelations[], total: count ?? 0 };
};

export const getAviso = async (id: string) => {
  const { data, error } = await supabase
    .from('avisos')
    .select(
      `*,
       cliente:clientes(*),
       tecnico_principal:profiles!avisos_tecnico_id_principal_fkey(id, nombre, apellidos, telefono),
       tecnico_secundario:profiles!avisos_tecnico_id_secundario_fkey(id, nombre, apellidos, telefono),
       maquina:maquinas(id, marca, modelo, numero_serie, ubicacion)`
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as AvisoWithRelations;
};

export interface CreateAvisoInput {
  serie?: string;
  cliente_id: string;
  tipo?: AvisoTipo;
  modalidad?: AvisoModalidad;
  prioridad?: AvisoPrioridad;
  descripcion: string;
  observaciones_internas?: string | null;
  fecha_prevista?: string | null;
  direccion_servicio?: string | null;
  poblacion_servicio?: string | null;
  cp_servicio?: string | null;
  marca?: string | null;
  modelo?: string | null;
  numero_serie?: string | null;
  maquina_id?: string | null;
  tecnico_id_principal?: string | null;
  tecnico_id_secundario?: string | null;
}

export const createAviso = async (input: CreateAvisoInput, orgId: string, userId: string) => {
  const estado: AvisoEstado = input.tecnico_id_principal ? 'asignado' : 'pendiente';
  const { data, error } = await supabase
    .from('avisos')
    .insert({ ...input, org_id: orgId, created_by: userId, estado })
    .select()
    .single();
  if (error) throw error;
  // Log evento
  await supabase.from('aviso_eventos').insert({
    aviso_id: (data as Aviso).id,
    org_id: orgId,
    tipo: 'creado',
    usuario_id: userId,
  });
  return data as Aviso;
};

export const updateAviso = async (id: string, patch: Partial<Aviso>) => {
  const { data, error } = await supabase.from('avisos').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data as Aviso;
};

// Mapa campo→etiqueta legible para el log de auditoría.
// Solo incluye los campos editables vía EditarAvisoModal: los cambios
// de estado / técnico / posponer ya tienen su propio evento.
const EDIT_FIELD_LABELS: Record<string, string> = {
  descripcion: 'descripción',
  tipo: 'tipo',
  modalidad: 'modalidad',
  prioridad: 'prioridad',
  marca: 'marca',
  modelo: 'modelo',
  numero_serie: 'nº serie',
  fecha_prevista: 'fecha prevista',
  hora_inicio: 'hora inicio',
  hora_fin: 'hora fin',
  tecnico_id_principal: 'técnico',
  direccion_servicio: 'dirección',
  poblacion_servicio: 'población',
  cp_servicio: 'código postal',
  observaciones_internas: 'observaciones internas',
  trabajo_realizado: 'trabajo realizado',
  materiales_usados: 'materiales utilizados',
};

/**
 * Registra un evento de auditoría tipo 'comentario' con los campos
 * que han cambiado en una edición de aviso. Si la lista está vacía
 * (no hubo cambios reales), no inserta nada.
 *
 * Usamos tipo='comentario' porque aviso_eventos.tipo es un check
 * limitado y este tipo ya se muestra en el timeline (no necesitamos
 * migración de schema). El prefijo "Aviso editado:" lo distingue
 * visualmente del resto de comentarios.
 */
export const logAvisoEditado = async (
  avisoId: string,
  orgId: string,
  userId: string,
  changedFields: string[]
): Promise<void> => {
  if (changedFields.length === 0) return;
  const labels = changedFields.map((f) => EDIT_FIELD_LABELS[f] ?? f);
  const mensaje = `Aviso editado: ${labels.join(', ')}.`;
  await supabase.from('aviso_eventos').insert({
    aviso_id: avisoId,
    org_id: orgId,
    tipo: 'comentario',
    mensaje,
    usuario_id: userId,
    metadata: { campos: changedFields },
  });
};

/**
 * Registra el evento canónico 'estado_cambiado' sin tocar el estado
 * de la fila avisos (a diferencia de changeEstadoAviso, que hace ambas
 * cosas y además stamp-ea hora_inicio / hora_fin).
 *
 * Pensado para flujos como drag&drop en el calendar donde el estado
 * se actualiza dentro del mismo updateAviso atómico que las franjas
 * horarias, pero queremos preservar el contrato del timeline:
 * "todo cambio de estado deja un evento estado_cambiado en el log".
 */
export const logEstadoCambiado = async (
  avisoId: string,
  orgId: string,
  userId: string,
  nuevoEstado: AvisoEstado,
  mensaje?: string
): Promise<void> => {
  await supabase.from('aviso_eventos').insert({
    aviso_id: avisoId,
    org_id: orgId,
    tipo: 'estado_cambiado',
    mensaje: mensaje ?? `→ ${nuevoEstado}`,
    usuario_id: userId,
    metadata: { estado: nuevoEstado },
  });
};

export const changeEstadoAviso = async (
  id: string,
  estado: AvisoEstado,
  userId: string,
  orgId: string,
  mensaje?: string
) => {
  const patch: Partial<Aviso> = { estado };
  if (estado === 'en_curso') patch.hora_inicio = new Date().toISOString();
  if (estado === 'completado') {
    patch.hora_fin = new Date().toISOString();
    patch.completed_at = new Date().toISOString();
  }
  const { data, error } = await supabase
    .from('avisos')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  await supabase.from('aviso_eventos').insert({
    aviso_id: id,
    org_id: orgId,
    tipo: 'estado_cambiado',
    mensaje: mensaje ?? `→ ${estado}`,
    usuario_id: userId,
    metadata: { estado },
  });
  return data as Aviso;
};

export const addComentarioAviso = async (
  avisoId: string,
  orgId: string,
  userId: string,
  mensaje: string
) => {
  const { data, error } = await supabase
    .from('aviso_eventos')
    .insert({
      aviso_id: avisoId,
      org_id: orgId,
      tipo: 'comentario',
      mensaje,
      usuario_id: userId,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const posponerAviso = async (
  avisoId: string,
  orgId: string,
  userId: string,
  nuevaFecha: string,
  motivo?: string | null
) => {
  // 1) Actualizar fecha prevista + asegurar estado 'asignado' (si estaba en_curso, vuelve a asignado)
  const { data: aviso, error: e1 } = await supabase
    .from('avisos')
    .select('estado')
    .eq('id', avisoId)
    .single();
  if (e1) throw e1;
  const nuevoEstado =
    (aviso as { estado: string }).estado === 'en_curso' ? 'asignado' : (aviso as { estado: string }).estado;
  const { error: e2 } = await supabase
    .from('avisos')
    .update({ fecha_prevista: nuevaFecha, estado: nuevoEstado })
    .eq('id', avisoId);
  if (e2) throw e2;
  // 2) Registrar evento
  await supabase.from('aviso_eventos').insert({
    aviso_id: avisoId,
    org_id: orgId,
    tipo: 'comentario',
    mensaje: motivo
      ? `Visita pospuesta a ${nuevaFecha}. ${motivo}`
      : `Visita pospuesta a ${nuevaFecha}.`,
    metadata: { fecha_prevista: nuevaFecha },
    usuario_id: userId,
  });
};

export const listEventosAviso = async (avisoId: string) => {
  const { data, error } = await supabase
    .from('aviso_eventos')
    .select('*, usuario:profiles(id, nombre, apellidos)')
    .eq('aviso_id', avisoId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};

export const listLineasAviso = async (avisoId: string) => {
  const { data, error } = await supabase
    .from('aviso_lineas')
    .select('*')
    .eq('aviso_id', avisoId)
    .order('orden');
  if (error) throw error;
  return (data ?? []) as AvisoLinea[];
};

export const addLineaAviso = async (
  linea: Omit<AvisoLinea, 'id' | 'created_at' | 'org_id'>,
  orgId: string
) => {
  const total =
    linea.cantidad * linea.precio_unitario * (1 - linea.descuento_pct / 100) * (1 + linea.iva_pct / 100);
  const { data, error } = await supabase
    .from('aviso_lineas')
    .insert({ ...linea, org_id: orgId, total: Number(total.toFixed(2)) })
    .select()
    .single();
  if (error) throw error;
  return data as AvisoLinea;
};

export const deleteLineaAviso = async (id: string) => {
  const { error } = await supabase.from('aviso_lineas').delete().eq('id', id);
  if (error) throw error;
};
