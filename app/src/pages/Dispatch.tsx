import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Filter,
} from 'lucide-react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  listAvisos,
  logAvisoEditado,
  logEstadoCambiado,
  updateAviso,
  type AvisoWithRelations,
} from '../lib/db/avisos';
import { listTecnicos } from '../lib/db/tecnicos';
import type { Aviso, AvisoEstado, Profile } from '../types/database';
import { useAuthStore } from '../store/authStore';
import WeekGrid from '../modules/dispatch/WeekGrid';
import UnassignedRow from '../modules/dispatch/UnassignedRow';
import AvisoCard from '../modules/dispatch/AvisoCard';
import CalendarView, { type ReschedulePatch } from '../modules/dispatch/CalendarView';

// ── Date helpers ────────────────────────────────────────────────
const startOfWeek = (input: Date): Date => {
  const d = new Date(input);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
};

const startOfMonth = (input: Date): Date => {
  const d = new Date(input);
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfMonth = (input: Date): Date => {
  const d = new Date(input);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  d.setHours(23, 59, 59, 999);
  return d;
};

const addDays = (d: Date, n: number): Date => {
  const out = new Date(d);
  out.setDate(out.getDate() + n);
  return out;
};

const ymd = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const formatES = (d: Date): string =>
  d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

const formatMonthYearES = (d: Date): string =>
  d.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });

const formatDayES = (d: Date): string =>
  d.toLocaleDateString('es-ES', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

// ─── Estados visibles ────────────────────────────────────────────
const BASE_ESTADOS: AvisoEstado[] = ['pendiente', 'asignado', 'en_curso'];
const EXTRA_ESTADOS: AvisoEstado[] = ['completado', 'facturado'];

type DispatchView = 'day' | 'week' | 'month';

interface CellTarget {
  tecnicoId: string | null;
  fecha: string | null;
}

const parseDropId = (id: string): CellTarget | null => {
  if (!id.startsWith('cell::')) return null;
  const [, tecRaw, fechaRaw] = id.split('::');
  const tecnicoId = tecRaw === '__unassigned__' ? null : tecRaw ?? null;
  const fecha = fechaRaw === '__none__' ? null : fechaRaw ?? null;
  return { tecnicoId, fecha };
};

// ─── Componente principal ───────────────────────────────────────
const Dispatch = () => {
  const navigate = useNavigate();
  const profile = useAuthStore((s) => s.profile);
  const organization = useAuthStore((s) => s.organization);

  const [view, setView] = useState<DispatchView>('week');
  // Fecha "ancla" — depende de la vista activa:
  //   day  → ese día concreto
  //   week → el lunes de esa semana
  //   month → primer día del mes
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfWeek(new Date()));
  const [showCompletados, setShowCompletados] = useState(false);
  const [tecnicos, setTecnicos] = useState<Profile[]>([]);
  const [avisos, setAvisos] = useState<AvisoWithRelations[]>([]);
  const [unassigned, setUnassigned] = useState<AvisoWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  // Rango de fechas a cargar según la vista.
  const { desde, hasta, days, label } = useMemo(() => {
    if (view === 'day') {
      const d = new Date(anchorDate);
      d.setHours(0, 0, 0, 0);
      return {
        desde: ymd(d),
        hasta: ymd(d),
        days: [d],
        label: formatDayES(d),
      };
    }
    if (view === 'month') {
      const first = startOfMonth(anchorDate);
      const last = endOfMonth(anchorDate);
      return {
        desde: ymd(first),
        hasta: ymd(last),
        days: [],
        label: formatMonthYearES(anchorDate).replace(/^\w/, (c) => c.toUpperCase()),
      };
    }
    // week
    const start = startOfWeek(anchorDate);
    const wkDays = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    return {
      desde: ymd(wkDays[0]),
      hasta: ymd(wkDays[6]),
      days: wkDays,
      label: `Semana del ${formatES(wkDays[0])}`,
    };
  }, [view, anchorDate]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  // ── Data fetch ──────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [tecs, rangeRes, unassignedRes] = await Promise.all([
        listTecnicos(),
        listAvisos({ desde, hasta, limit: 500 }),
        listAvisos({ tecnicoId: 'all', estado: 'pendiente', limit: 100 }),
      ]);
      setTecnicos(tecs);
      setAvisos(rangeRes.rows);
      setUnassigned(
        unassignedRes.rows.filter((a) => !a.tecnico_id_principal || !a.fecha_prevista),
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error cargando datos');
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ── Filtrado avisos por estado visible ─────────────────────
  const filteredAvisos = useMemo(() => {
    const allowed = showCompletados
      ? [...BASE_ESTADOS, ...EXTRA_ESTADOS]
      : BASE_ESTADOS;
    return avisos.filter((a) => allowed.includes(a.estado));
  }, [avisos, showCompletados]);

  // ── Bucket avisos por (tecnico, fecha) — solo vista semana ─
  const avisosByCell = useMemo(() => {
    if (view !== 'week') return new Map<string, AvisoWithRelations[]>();
    const map = new Map<string, AvisoWithRelations[]>();
    for (const a of filteredAvisos) {
      if (!a.tecnico_id_principal || !a.fecha_prevista) continue;
      const key = `${a.tecnico_id_principal}|${a.fecha_prevista.slice(0, 10)}`;
      const existing = map.get(key);
      if (existing) existing.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [filteredAvisos, view]);

  // ── Active aviso para overlay del drag ──────────────────────
  const activeAviso = useMemo<AvisoWithRelations | null>(() => {
    if (!activeId) return null;
    return (
      avisos.find((a) => a.id === activeId) ??
      unassigned.find((a) => a.id === activeId) ??
      null
    );
  }, [activeId, avisos, unassigned]);

  // ── Navegación ──────────────────────────────────────────────
  const handlePrev = useCallback(() => {
    setAnchorDate((d) => {
      if (view === 'day') return addDays(d, -1);
      if (view === 'month') {
        const next = new Date(d);
        next.setMonth(next.getMonth() - 1);
        return startOfMonth(next);
      }
      return addDays(d, -7);
    });
  }, [view]);

  const handleNext = useCallback(() => {
    setAnchorDate((d) => {
      if (view === 'day') return addDays(d, 1);
      if (view === 'month') {
        const next = new Date(d);
        next.setMonth(next.getMonth() + 1);
        return startOfMonth(next);
      }
      return addDays(d, 7);
    });
  }, [view]);

  const handleToday = useCallback(() => {
    const today = new Date();
    if (view === 'day') {
      today.setHours(0, 0, 0, 0);
      setAnchorDate(today);
    } else if (view === 'month') {
      setAnchorDate(startOfMonth(today));
    } else {
      setAnchorDate(startOfWeek(today));
    }
  }, [view]);

  // Cambio de vista inteligente:
  //  - week/month → day: si HOY cae dentro del rango visible (semana o
  //    mes actual), salta a HOY (lo más útil 99% de los casos); si no,
  //    al primer día del rango.
  //  - day → week/month: normaliza la ancla a inicio de semana/mes
  //    conservando la fecha como contexto.
  const handleSwitchView = useCallback((next: DispatchView) => {
    setView((prev) => {
      setAnchorDate((d) => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        if (next === 'day') {
          if (prev === 'week') {
            const ws = startOfWeek(d);
            const we = addDays(ws, 6);
            return today >= ws && today <= we ? today : ws;
          }
          if (prev === 'month') {
            const ms = startOfMonth(d);
            const me = endOfMonth(d);
            return today >= ms && today <= me ? today : ms;
          }
          // ya estamos en day → mantener
          const copy = new Date(d);
          copy.setHours(0, 0, 0, 0);
          return copy;
        }
        if (next === 'month') return startOfMonth(d);
        return startOfWeek(d);
      });
      return next;
    });
  }, []);

  // Click en una fecha concreta (header de semana, celda de mes, etc.)
  // → cambiar a vista día con esa fecha.
  const handleSwitchToDayAt = useCallback((d: Date) => {
    const copy = new Date(d);
    copy.setHours(0, 0, 0, 0);
    setAnchorDate(copy);
    setView('day');
  }, []);

  const handleOpenAviso = useCallback(
    (id: string) => navigate(`/avisos/${id}`),
    [navigate],
  );

  // Reschedule por drag&drop / resize en la vista Día del calendar.
  // Hace update optimista del estado local, persiste vía updateAviso,
  // loguea evento de auditoría con los campos cambiados, y revierte si
  // falla la persistencia.
  const handleReschedule = useCallback(
    async (avisoId: string, patch: ReschedulePatch) => {
      const current = avisos.find((a) => a.id === avisoId);
      if (!current) return;

      // Si pasa a "Sin asignar", baja a pendiente. Si estaba pendiente y
      // ahora tiene técnico, sube a asignado. En otros estados mantenemos
      // el estado actual (no degradamos un en_curso por mover su franja).
      let nuevoEstado: AvisoEstado = current.estado;
      if (!patch.tecnico_id_principal) {
        nuevoEstado = 'pendiente';
      } else if (current.estado === 'pendiente') {
        nuevoEstado = 'asignado';
      }

      const dbPatch: Partial<Aviso> = {
        fecha_prevista: patch.fecha_prevista,
        hora_inicio: patch.hora_inicio,
        hora_fin: patch.hora_fin,
        tecnico_id_principal: patch.tecnico_id_principal,
        estado: nuevoEstado,
      };

      // Diff para el log: usamos los mismos campos canónicos que
      // EDIT_FIELD_LABELS conoce, plus 'tecnico' como etiqueta legible.
      const changed: string[] = [];
      if ((current.fecha_prevista ?? '').slice(0, 10) !== patch.fecha_prevista) {
        changed.push('fecha_prevista');
      }
      if ((current.hora_inicio ?? null) !== patch.hora_inicio) changed.push('hora_inicio');
      if ((current.hora_fin ?? null) !== patch.hora_fin) changed.push('hora_fin');
      if ((current.tecnico_id_principal ?? null) !== patch.tecnico_id_principal) {
        changed.push('tecnico_id_principal');
      }
      if (changed.length === 0) return; // nada que persistir

      // Snapshot SOLO de los campos que vamos a tocar. Si entre el
      // apply optimista y el rollback ocurre un loadData() concurrente
      // (o el aviso desaparece del listado por un filtro), restaurar el
      // objeto entero pisaría datos frescos. Revertimos sólo el delta.
      const inversePatch: Partial<Aviso> = {
        fecha_prevista: current.fecha_prevista,
        hora_inicio: current.hora_inicio,
        hora_fin: current.hora_fin,
        tecnico_id_principal: current.tecnico_id_principal,
        estado: current.estado,
      };

      setAvisos((list) =>
        list.map((a) => (a.id === avisoId ? { ...a, ...dbPatch } : a)),
      );

      const estadoCambio = nuevoEstado !== current.estado;

      try {
        await updateAviso(avisoId, dbPatch);
        if (profile && organization) {
          try {
            // Log canónico de cambio de estado (mantiene el contrato del
            // timeline) + log de campos editados. Ambos son best-effort.
            if (estadoCambio) {
              await logEstadoCambiado(
                avisoId,
                organization.id,
                profile.id,
                nuevoEstado,
                `→ ${nuevoEstado} (reprogramación)`,
              );
            }
            await logAvisoEditado(avisoId, organization.id, profile.id, changed);
          } catch (e) {
            console.warn('No se pudo registrar el evento de reschedule:', e);
          }
        }
      } catch (err) {
        setAvisos((list) =>
          list.map((a) => (a.id === avisoId ? { ...a, ...inversePatch } : a)),
        );
        setErrorMsg(err instanceof Error ? err.message : 'No se pudo reprogramar el aviso');
      }
    },
    [avisos, profile, organization],
  );

  // ── Drag handlers (solo vista week) ─────────────────────────
  const handleDragStart = (event: DragStartEvent) => setActiveId(String(event.active.id));

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const target = parseDropId(String(over.id));
    if (!target) return;

    const avisoId = String(active.id);
    const current =
      avisos.find((a) => a.id === avisoId) ??
      unassigned.find((a) => a.id === avisoId);
    if (!current) return;

    const currentFecha = current.fecha_prevista ? current.fecha_prevista.slice(0, 10) : null;
    if (current.tecnico_id_principal === target.tecnicoId && currentFecha === target.fecha) return;

    let nuevoEstado: AvisoEstado = current.estado;
    if (!target.tecnicoId || !target.fecha) nuevoEstado = 'pendiente';
    else if (current.estado === 'pendiente') nuevoEstado = 'asignado';

    const patch: Partial<Aviso> = {
      tecnico_id_principal: target.tecnicoId,
      fecha_prevista: target.fecha,
      estado: nuevoEstado,
    };

    const updatedAviso: AvisoWithRelations = {
      ...current,
      tecnico_id_principal: target.tecnicoId,
      fecha_prevista: target.fecha,
      estado: nuevoEstado,
    };

    const prevAvisos = avisos;
    const prevUnassigned = unassigned;

    if (target.tecnicoId && target.fecha) {
      setUnassigned((list) => list.filter((a) => a.id !== avisoId));
      setAvisos((list) => [...list.filter((a) => a.id !== avisoId), updatedAviso]);
    } else {
      setAvisos((list) => list.filter((a) => a.id !== avisoId));
      setUnassigned((list) => [...list.filter((a) => a.id !== avisoId), updatedAviso]);
    }

    try {
      await updateAviso(avisoId, patch);
    } catch (err) {
      setAvisos(prevAvisos);
      setUnassigned(prevUnassigned);
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo mover el aviso');
    }
  };

  // ── Render ──────────────────────────────────────────────────
  const content = (
    <div className="space-y-6">
      {/* Header unificado */}
      <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
            <CalendarIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
              Planificación
            </h1>
            <p className="text-sm text-[var(--color-text-soft)]">{label}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View switcher Day / Week / Month */}
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
            {(['day', 'week', 'month'] as DispatchView[]).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => handleSwitchView(v)}
                aria-pressed={view === v}
                className={`focus-ring px-3 py-1.5 text-xs font-semibold transition-colors ${
                  view === v
                    ? 'bg-[var(--color-brand-100)] text-[var(--color-brand-700)]'
                    : 'text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]'
                }`}
              >
                {v === 'day' ? 'Día' : v === 'week' ? 'Semana' : 'Mes'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowCompletados((b) => !b)}
            className={`focus-ring inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showCompletados
                ? 'border-[var(--color-brand-400)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]'
            }`}
            aria-pressed={showCompletados}
          >
            <Filter className="h-3.5 w-3.5" />
            {showCompletados ? 'Ocultar completados' : 'Ver completados'}
          </button>

          {/* Prev / Today / Next */}
          <div className="flex items-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
            <button
              type="button"
              onClick={handlePrev}
              className="focus-ring inline-flex items-center px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]"
              aria-label="Anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="focus-ring border-x border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-700)] hover:bg-[var(--color-cream-2)]"
            >
              Hoy
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="focus-ring inline-flex items-center px-2.5 py-1.5 text-xs font-semibold text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]"
              aria-label="Siguiente"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {errorMsg && (
        <div className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">
          {errorMsg}
        </div>
      )}

      {/* Vista activa */}
      {view === 'week' && (
        <>
          <UnassignedRow avisos={unassigned} onOpenAviso={handleOpenAviso} />
          {loading ? (
            <SkeletonGrid />
          ) : tecnicos.length === 0 ? (
            <EmptyTecnicos onGoToEquipo={() => navigate('/tecnicos')} />
          ) : (
            <WeekGrid
              tecnicos={tecnicos}
              days={days}
              avisosByCell={avisosByCell}
              onOpenAviso={handleOpenAviso}
              onDayClick={handleSwitchToDayAt}
            />
          )}
        </>
      )}

      {(view === 'day' || view === 'month') && (
        <>
          {/* Sin asignar solo en vista día (en mes no aporta) */}
          {view === 'day' && unassigned.length > 0 && (
            <UnassignedRow avisos={unassigned} onOpenAviso={handleOpenAviso} />
          )}
          {loading ? (
            <div className="card flex h-[70vh] items-center justify-center text-[var(--color-text-mute)]">
              Cargando…
            </div>
          ) : view === 'day' && tecnicos.length === 0 ? (
            <EmptyTecnicos onGoToEquipo={() => navigate('/tecnicos')} />
          ) : (
            <CalendarView
              view={view}
              date={anchorDate}
              onNavigate={(d) => setAnchorDate(d)}
              onSwitchToDay={handleSwitchToDayAt}
              avisos={filteredAvisos}
              tecnicos={tecnicos}
              onReschedule={handleReschedule}
            />
          )}
        </>
      )}
    </div>
  );

  // El drag&drop solo aplica a la vista semana.
  if (view === 'week') {
    return (
      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        {content}
        <DragOverlay>{activeAviso ? <AvisoCard aviso={activeAviso} overlay /> : null}</DragOverlay>
      </DndContext>
    );
  }
  return content;
};

// ─── Empty + skeleton ──────────────────────────────────────────
const EmptyTecnicos = ({ onGoToEquipo }: { onGoToEquipo: () => void }) => (
  <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    </div>
    <div>
      <h3 className="text-base font-bold text-[var(--color-text)]">Aún no hay técnicos</h3>
      <p className="mt-1 max-w-md text-sm text-[var(--color-text-soft)]">
        Para empezar a planificar, primero da de alta a tu equipo de técnicos y supervisores.
      </p>
    </div>
    <button
      type="button"
      onClick={onGoToEquipo}
      className="focus-ring brand-gradient mt-2 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
    >
      Crea técnicos en Equipo
    </button>
  </div>
);

const SkeletonGrid = () => (
  <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
    <div className="grid" style={{ gridTemplateColumns: 'minmax(120px, 180px) repeat(7, minmax(0, 1fr))' }}>
      <div className="border-b border-r border-[var(--color-border)] bg-[var(--color-cream-2)] px-3 py-2">
        <div className="h-3 w-16 animate-pulse rounded bg-[var(--color-cream-3)]" />
      </div>
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="border-b border-r border-[var(--color-border)] bg-[var(--color-cream-2)] px-3 py-2">
          <div className="h-3 w-10 animate-pulse rounded bg-[var(--color-cream-3)]" />
          <div className="mt-1 h-4 w-12 animate-pulse rounded bg-[var(--color-cream-3)]" />
        </div>
      ))}
      {Array.from({ length: 4 }).map((_, r) => (
        <RowSkeleton key={r} />
      ))}
    </div>
  </div>
);

const RowSkeleton = () => (
  <>
    <div className="flex items-center gap-2 border-b border-r border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-3">
      <div className="h-8 w-8 animate-pulse rounded-full bg-[var(--color-cream-3)]" />
      <div className="h-3 w-24 animate-pulse rounded bg-[var(--color-cream-3)]" />
    </div>
    {Array.from({ length: 7 }).map((_, i) => (
      <div key={i} className="min-h-[120px] border-b border-r border-[var(--color-border)] bg-[var(--color-cream)] p-2">
        <div className="h-12 w-full animate-pulse rounded bg-[var(--color-cream-2)]" />
      </div>
    ))}
  </>
);

export default Dispatch;
