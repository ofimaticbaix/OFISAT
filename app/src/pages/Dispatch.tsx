import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { listAvisos, updateAviso, type AvisoWithRelations } from '../lib/db/avisos';
import { listTecnicos } from '../lib/db/tecnicos';
import type { Aviso, AvisoEstado, Profile } from '../types/database';
import WeekHeader from '../modules/dispatch/WeekHeader';
import WeekGrid from '../modules/dispatch/WeekGrid';
import UnassignedRow from '../modules/dispatch/UnassignedRow';
import AvisoCard from '../modules/dispatch/AvisoCard';

// ── Date helpers (lun-dom) ───────────────────────────────────────
const startOfWeek = (input: Date): Date => {
  const d = new Date(input);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day; // back to Monday
  d.setDate(d.getDate() + diff);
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

// Visible estados base (sin completados)
const BASE_ESTADOS: AvisoEstado[] = ['pendiente', 'asignado', 'en_curso'];
const EXTRA_ESTADOS: AvisoEstado[] = ['completado', 'facturado'];

interface CellTarget {
  tecnicoId: string | null;
  fecha: string | null;
}

const parseDropId = (id: string): CellTarget | null => {
  // Expected pattern: cell::<tecnicoId|__unassigned__>::<YYYY-MM-DD|__none__>
  if (!id.startsWith('cell::')) return null;
  const [, tecRaw, fechaRaw] = id.split('::');
  const tecnicoId = tecRaw === '__unassigned__' ? null : tecRaw ?? null;
  const fecha = fechaRaw === '__none__' ? null : fechaRaw ?? null;
  return { tecnicoId, fecha };
};

const Dispatch = () => {
  const navigate = useNavigate();

  const [weekStart, setWeekStart] = useState<Date>(() => startOfWeek(new Date()));
  const [showCompletados, setShowCompletados] = useState(false);
  const [tecnicos, setTecnicos] = useState<Profile[]>([]);
  const [avisos, setAvisos] = useState<AvisoWithRelations[]>([]);
  const [unassigned, setUnassigned] = useState<AvisoWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const desde = useMemo(() => ymd(days[0]), [days]);
  const hasta = useMemo(() => ymd(days[6]), [days]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
  );

  // ── Data fetch ─────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [tecs, weekRes, unassignedRes] = await Promise.all([
        listTecnicos(),
        listAvisos({ desde, hasta, limit: 500 }),
        listAvisos({ tecnicoId: 'all', estado: 'pendiente', limit: 100 }),
      ]);
      setTecnicos(tecs);
      setAvisos(weekRes.rows);
      // De los pendientes, quedarnos sólo con los que no tienen técnico ni fecha
      setUnassigned(
        unassignedRes.rows.filter((a) => !a.tecnico_id_principal || !a.fecha_prevista),
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error cargando datos';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  }, [desde, hasta]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // ── Bucket avisos by (tecnico, fecha) for the grid ────────────
  const avisosByCell = useMemo(() => {
    const map = new Map<string, AvisoWithRelations[]>();
    const filtered = avisos.filter((a) =>
      showCompletados
        ? [...BASE_ESTADOS, ...EXTRA_ESTADOS].includes(a.estado)
        : BASE_ESTADOS.includes(a.estado),
    );
    for (const a of filtered) {
      if (!a.tecnico_id_principal || !a.fecha_prevista) continue;
      const key = `${a.tecnico_id_principal}|${a.fecha_prevista.slice(0, 10)}`;
      const existing = map.get(key);
      if (existing) existing.push(a);
      else map.set(key, [a]);
    }
    return map;
  }, [avisos, showCompletados]);

  // Active aviso for drag overlay
  const activeAviso = useMemo<AvisoWithRelations | null>(() => {
    if (!activeId) return null;
    return (
      avisos.find((a) => a.id === activeId) ??
      unassigned.find((a) => a.id === activeId) ??
      null
    );
  }, [activeId, avisos, unassigned]);

  // ── Navigation handlers ────────────────────────────────────────
  const handlePrev = useCallback(() => setWeekStart((d) => addDays(d, -7)), []);
  const handleNext = useCallback(() => setWeekStart((d) => addDays(d, 7)), []);
  const handleToday = useCallback(() => setWeekStart(startOfWeek(new Date())), []);
  const handleToggleCompletados = useCallback(() => setShowCompletados((v) => !v), []);

  const handleOpenAviso = useCallback(
    (id: string) => {
      navigate(`/avisos/${id}`);
    },
    [navigate],
  );

  // ── Drag handlers ─────────────────────────────────────────────
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const target = parseDropId(String(over.id));
    if (!target) return;

    const avisoId = String(active.id);
    const currentInGrid = avisos.find((a) => a.id === avisoId);
    const currentInUnassigned = unassigned.find((a) => a.id === avisoId);
    const current = currentInGrid ?? currentInUnassigned;
    if (!current) return;

    const currentFecha = current.fecha_prevista ? current.fecha_prevista.slice(0, 10) : null;
    // No-op si se suelta en la misma celda
    if (
      current.tecnico_id_principal === target.tecnicoId &&
      currentFecha === target.fecha
    ) {
      return;
    }

    // Calcular nuevo estado:
    // - Si se mueve a la zona "sin asignar" → pendiente
    // - Si era pendiente y va a una celda con técnico → asignado
    // - En cualquier otro caso, mantener el estado actual (no degradamos en_curso/completado)
    let nuevoEstado: AvisoEstado = current.estado;
    if (!target.tecnicoId || !target.fecha) {
      nuevoEstado = 'pendiente';
    } else if (current.estado === 'pendiente') {
      nuevoEstado = 'asignado';
    }

    const patch: Partial<Aviso> = {
      tecnico_id_principal: target.tecnicoId,
      fecha_prevista: target.fecha,
      estado: nuevoEstado,
    };

    // Optimistic update
    const updatedAviso: AvisoWithRelations = {
      ...current,
      tecnico_id_principal: target.tecnicoId,
      fecha_prevista: target.fecha,
      estado: nuevoEstado,
    };

    const prevAvisos = avisos;
    const prevUnassigned = unassigned;

    // Move between lists optimistically
    if (target.tecnicoId && target.fecha) {
      setUnassigned((list) => list.filter((a) => a.id !== avisoId));
      setAvisos((list) => {
        const without = list.filter((a) => a.id !== avisoId);
        return [...without, updatedAviso];
      });
    } else {
      setAvisos((list) => list.filter((a) => a.id !== avisoId));
      setUnassigned((list) => {
        const without = list.filter((a) => a.id !== avisoId);
        return [...without, updatedAviso];
      });
    }

    try {
      await updateAviso(avisoId, patch);
    } catch (err) {
      // Rollback
      setAvisos(prevAvisos);
      setUnassigned(prevUnassigned);
      const msg = err instanceof Error ? err.message : 'No se pudo mover el aviso';
      setErrorMsg(msg);
    }
  };

  // ── Render ────────────────────────────────────────────────────
  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="space-y-6">
        <WeekHeader
          weekStart={weekStart}
          onPrev={handlePrev}
          onNext={handleNext}
          onToday={handleToday}
          showCompletados={showCompletados}
          onToggleCompletados={handleToggleCompletados}
        />

        {errorMsg && (
          <div className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">
            {errorMsg}
          </div>
        )}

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
          />
        )}
      </div>

      <DragOverlay>
        {activeAviso ? <AvisoCard aviso={activeAviso} overlay /> : null}
      </DragOverlay>
    </DndContext>
  );
};

// ── Empty + skeleton states ─────────────────────────────────────
const EmptyTecnicos = ({ onGoToEquipo }: { onGoToEquipo: () => void }) => (
  <div className="card flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
      <svg
        className="h-6 w-6"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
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
    <div
      className="grid min-w-[900px]"
      style={{ gridTemplateColumns: '180px repeat(7, minmax(140px, 1fr))' }}
    >
      <div className="border-b border-r border-[var(--color-border)] bg-[var(--color-cream-2)] px-3 py-2">
        <div className="h-3 w-16 animate-pulse rounded bg-[var(--color-cream-3)]" />
      </div>
      {Array.from({ length: 7 }).map((_, i) => (
        <div
          key={i}
          className="border-b border-r border-[var(--color-border)] bg-[var(--color-cream-2)] px-3 py-2"
        >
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
      <div
        key={i}
        className="min-h-[120px] border-b border-r border-[var(--color-border)] bg-[var(--color-cream)] p-2"
      >
        <div className="h-12 w-full animate-pulse rounded bg-[var(--color-cream-2)]" />
      </div>
    ))}
  </>
);

export default Dispatch;
