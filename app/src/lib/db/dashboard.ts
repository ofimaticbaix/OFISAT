import { supabase } from '../supabase';
import type { AvisoEstado } from '../../types/database';

export interface DashboardKpis {
  pendientes: number;
  enCurso: number;
  completadosHoy: number;
  porFacturar: number;
  totalPorFacturarEur: number;
}

const startOfTodayIso = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

export const loadDashboardKpis = async (): Promise<DashboardKpis> => {
  const head = (estado: AvisoEstado | 'completadosHoy' | 'porFacturar') => {
    if (estado === 'completadosHoy') {
      return supabase
        .from('avisos')
        .select('*', { count: 'exact', head: true })
        .eq('estado', 'completado')
        .gte('completed_at', startOfTodayIso());
    }
    if (estado === 'porFacturar') {
      return supabase
        .from('avisos')
        .select('total_con_iva', { count: 'exact' })
        .eq('estado', 'completado');
    }
    return supabase.from('avisos').select('*', { count: 'exact', head: true }).eq('estado', estado);
  };

  const [{ count: pendientes }, { count: enCurso }, { count: completadosHoy }, porFact] =
    await Promise.all([head('pendiente'), head('en_curso'), head('completadosHoy'), head('porFacturar')]);

  const totalPorFacturarEur = (porFact.data ?? []).reduce(
    (acc, r) => acc + Number((r as { total_con_iva?: number }).total_con_iva ?? 0),
    0
  );

  return {
    pendientes: pendientes ?? 0,
    enCurso: enCurso ?? 0,
    completadosHoy: completadosHoy ?? 0,
    porFacturar: porFact.count ?? 0,
    totalPorFacturarEur,
  };
};

export const loadProximosAvisos = async (limit = 5) => {
  const { data, error } = await supabase
    .from('avisos')
    .select(
      `id, numero, serie, estado, prioridad, fecha_prevista,
       cliente:clientes(razon_social),
       tecnico_principal:profiles!avisos_tecnico_id_principal_fkey(nombre, apellidos)`
    )
    .in('estado', ['pendiente', 'asignado', 'en_curso'])
    .order('fecha_prevista', { ascending: true, nullsFirst: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
};

export const loadEquipoEstado = async () => {
  // Lista técnicos del org + cuántos avisos en_curso tienen
  const { data: tecnicos, error } = await supabase
    .from('profiles')
    .select('id, nombre, apellidos, role, activo')
    .in('role', ['tecnico', 'supervisor'])
    .eq('activo', true)
    .order('nombre');
  if (error) throw error;
  if (!tecnicos || tecnicos.length === 0) return [];

  const { data: enCurso } = await supabase
    .from('avisos')
    .select('tecnico_id_principal')
    .eq('estado', 'en_curso');
  const counts = new Map<string, number>();
  (enCurso ?? []).forEach((a) => {
    const id = (a as { tecnico_id_principal?: string }).tecnico_id_principal;
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  });
  return (tecnicos as Array<{ id: string; nombre: string; apellidos: string | null; role: string }>).map((t) => ({
    ...t,
    avisos_en_curso: counts.get(t.id) ?? 0,
  }));
};
