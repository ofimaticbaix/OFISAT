import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Play,
  MapPin,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { listAvisos, type AvisoWithRelations } from '../lib/db/avisos';
import type { AvisoEstado } from '../types/database';

// ── Helpers de semana ────────────────────────────────────────────

const startOfWeek = (d: Date): Date => {
  const date = new Date(d);
  const day = date.getDay(); // 0 = domingo, 1 = lunes...
  const diff = (day === 0 ? -6 : 1 - day);
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (d: Date, n: number): Date => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

const DAY_NAMES = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

const fmtWeekHeader = (start: Date): string => {
  const end = addDays(start, 6);
  const sameMonth = start.getMonth() === end.getMonth();
  const sM = start.toLocaleDateString('es-ES', { month: 'short' });
  const eM = end.toLocaleDateString('es-ES', { month: 'short' });
  if (sameMonth) return `${start.getDate()} – ${end.getDate()} ${sM} ${end.getFullYear()}`;
  return `${start.getDate()} ${sM} – ${end.getDate()} ${eM} ${end.getFullYear()}`;
};

const isToday = (d: Date): boolean => {
  const t = new Date();
  return d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate();
};

// ── Estado helpers ───────────────────────────────────────────────

const ESTADO_LABEL: Record<AvisoEstado, string> = {
  pendiente: 'Pendiente',
  asignado: 'Asignado',
  en_curso: 'En curso',
  completado: 'Completado',
  facturado: 'Facturado',
  cancelado: 'Cancelado',
};

const PRIO_ICON = (p: string) => {
  if (p === 'urgente' || p === 'alta') {
    return <AlertTriangle className="w-3.5 h-3.5 shrink-0" />;
  }
  return null;
};

const MiAgenda = () => {
  const profile = useAuthStore((s) => s.profile);
  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()));
  const [avisos, setAvisos] = useState<AvisoWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const desde = useMemo(() => isoDate(weekStart), [weekStart]);
  const hasta = useMemo(() => isoDate(addDays(weekStart, 6)), [weekStart]);

  const load = useCallback(async () => {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const { rows } = await listAvisos({ tecnicoId: profile.id, desde, hasta, limit: 200 });
      // En curso se mantiene visible aunque la fecha quede fuera del rango, así que también
      // pedimos todos los "en_curso" del técnico para no perder los que arrastran de antes.
      const enCurso = await listAvisos({ tecnicoId: profile.id, estado: 'en_curso', limit: 50 });
      const map = new Map(rows.map((a) => [a.id, a]));
      enCurso.rows.forEach((a) => map.set(a.id, a));
      setAvisos(Array.from(map.values()));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error cargando agenda');
    } finally {
      setLoading(false);
    }
  }, [profile?.id, desde, hasta]);

  useEffect(() => {
    void load();
  }, [load]);

  // Agrupar avisos por día (solo los que caen en esa fecha) + bandeja "sin fecha / arrastrados"
  const { byDay, sinFecha } = useMemo(() => {
    const grouped = new Map<string, AvisoWithRelations[]>();
    const sin: AvisoWithRelations[] = [];
    days.forEach((d) => grouped.set(isoDate(d), []));
    avisos.forEach((a) => {
      const f = a.fecha_prevista ? a.fecha_prevista.slice(0, 10) : null;
      if (f && grouped.has(f)) {
        grouped.get(f)!.push(a);
      } else if (a.estado === 'en_curso') {
        // En curso fuera de esta semana → bandeja "arrastrados"
        sin.push(a);
      }
    });
    return { byDay: grouped, sinFecha: sin };
  }, [avisos, days]);

  const goPrev = () => setWeekStart((d) => addDays(d, -7));
  const goNext = () => setWeekStart((d) => addDays(d, 7));
  const goToday = () => setWeekStart(startOfWeek(new Date()));

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-sm text-[var(--color-text-soft)] font-medium">
            Hola, {profile?.nombre}
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Calendar className="w-6 h-6 text-[var(--color-brand-600)]" />
            Mi agenda
          </h1>
          <p className="text-[var(--color-text-soft)] mt-1">{fmtWeekHeader(weekStart)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={goPrev}
            className="w-10 h-10 grid place-items-center rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] focus-ring"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={goToday}
            className="px-4 h-10 rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] font-semibold focus-ring"
          >
            Hoy
          </button>
          <button
            onClick={goNext}
            className="w-10 h-10 grid place-items-center rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] focus-ring"
            aria-label="Semana siguiente"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Bandeja "Arrastrados" — avisos en curso de semanas anteriores */}
      {sinFecha.length > 0 && (
        <section className="card-soft p-4">
          <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-[var(--color-warning)]">
            <Clock className="w-4 h-4" />
            Trabajos en curso de semanas anteriores ({sinFecha.length})
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {sinFecha.map((a) => (
              <AvisoCard key={a.id} aviso={a} />
            ))}
          </div>
        </section>
      )}

      {/* Estado de carga / error */}
      {error && (
        <div className="card p-4 bg-[var(--color-danger-soft)] border-[var(--color-danger)] text-[var(--color-danger)]">
          {error}
          <button onClick={load} className="ml-3 underline font-semibold">
            Reintentar
          </button>
        </div>
      )}

      {/* Grid semanal */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-7 gap-3">
        {days.map((d, i) => {
          const key = isoDate(d);
          const list = byDay.get(key) ?? [];
          const today = isToday(d);
          return (
            <div
              key={key}
              className={`card p-3 min-h-[160px] ${today ? 'ring-2 ring-[var(--color-brand-500)]' : ''}`}
            >
              <div className="flex items-baseline justify-between mb-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-mute)]">
                    {DAY_NAMES[i]}
                  </span>
                  <span className={`text-lg font-bold ${today ? 'text-[var(--color-brand-700)]' : 'text-[var(--color-text)]'}`}>
                    {d.getDate()}
                  </span>
                </div>
                {list.length > 0 && (
                  <span className="text-xs text-[var(--color-text-mute)] font-mono">{list.length}</span>
                )}
              </div>
              {loading ? (
                <div className="h-16 rounded-lg bg-[var(--color-cream-2)] animate-pulse" />
              ) : list.length === 0 ? (
                <p className="text-xs text-[var(--color-text-mute)] italic">Sin avisos</p>
              ) : (
                <ul className="space-y-2">
                  {list.map((a) => (
                    <li key={a.id}>
                      <AvisoCard aviso={a} compact />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>

      {/* Empty inicial */}
      {!loading && avisos.length === 0 && (
        <div className="card p-8 text-center">
          <Calendar className="w-10 h-10 mx-auto text-[var(--color-text-mute)] mb-3" />
          <h3 className="font-bold mb-1">Esta semana está despejada</h3>
          <p className="text-sm text-[var(--color-text-soft)]">
            Cuando te asignen avisos aparecerán aquí.
          </p>
        </div>
      )}
    </div>
  );
};

// ── Card de aviso ────────────────────────────────────────────────

interface AvisoCardProps {
  aviso: AvisoWithRelations;
  compact?: boolean;
}

const AvisoCard = ({ aviso, compact = false }: AvisoCardProps) => {
  const cliente = aviso.cliente?.razon_social ?? 'Sin cliente';
  const estadoColor: Record<AvisoEstado, string> = {
    pendiente: 'var(--color-aviso-pendiente)',
    asignado: 'var(--color-aviso-asignado)',
    en_curso: 'var(--color-aviso-en-curso)',
    completado: 'var(--color-aviso-completado)',
    facturado: 'var(--color-aviso-facturado)',
    cancelado: 'var(--color-aviso-cancelado)',
  };
  const StateIcon = aviso.estado === 'completado' ? CheckCircle2 : aviso.estado === 'en_curso' ? Play : null;

  return (
    <Link
      to={`/avisos/${aviso.id}`}
      className={`block rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-brand-400)] hover:shadow-sm transition-all ${compact ? 'p-2' : 'p-3'}`}
    >
      <div className="flex items-start gap-2">
        <span
          className="w-2 h-2 rounded-full mt-1.5 shrink-0"
          style={{ backgroundColor: estadoColor[aviso.estado] }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-mono text-[var(--color-text-mute)] mb-0.5">
            {aviso.serie}-{String(aviso.numero).padStart(4, '0')}
            {PRIO_ICON(aviso.prioridad)}
            {StateIcon && <StateIcon className="w-3 h-3" />}
          </div>
          <div className={`font-semibold text-[var(--color-text)] truncate ${compact ? 'text-xs' : 'text-sm'}`}>
            {cliente}
          </div>
          {!compact && (
            <>
              <p className="text-xs text-[var(--color-text-soft)] truncate mt-0.5">
                {aviso.descripcion}
              </p>
              {aviso.direccion_servicio && (
                <p className="flex items-center gap-1 text-xs text-[var(--color-text-mute)] mt-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span className="truncate">{aviso.direccion_servicio}</span>
                </p>
              )}
            </>
          )}
          <div className="mt-1 text-[10px] uppercase tracking-wider font-semibold" style={{ color: estadoColor[aviso.estado] }}>
            {ESTADO_LABEL[aviso.estado]}
          </div>
        </div>
      </div>
    </Link>
  );
};

export default MiAgenda;
