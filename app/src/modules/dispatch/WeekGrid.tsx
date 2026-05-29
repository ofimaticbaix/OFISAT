import { useDroppable } from '@dnd-kit/core';
import type { Profile } from '../../types/database';
import type { AvisoWithRelations } from '../../lib/db/avisos';
import AvisoCard from './AvisoCard';

interface WeekGridProps {
  tecnicos: Profile[];
  days: Date[];
  /** key = `${tecnicoId}|${YYYY-MM-DD}` */
  avisosByCell: Map<string, AvisoWithRelations[]>;
  onOpenAviso?: (id: string) => void;
  /** Click en el header de un día → switch a vista día. */
  onDayClick?: (date: Date) => void;
}

const ymd = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const isSameDay = (a: Date, b: Date): boolean =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

interface CellProps {
  tecnicoId: string;
  fecha: string;
  avisos: AvisoWithRelations[];
  onOpenAviso?: (id: string) => void;
}

const Cell = ({ tecnicoId, fecha, avisos, onOpenAviso }: CellProps) => {
  const dropId = `cell::${tecnicoId}::${fecha}`;
  const { isOver, setNodeRef } = useDroppable({
    id: dropId,
    data: { type: 'cell', tecnicoId, fecha },
  });

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[120px] flex-col gap-1.5 border-b border-r border-[var(--color-border)] p-1.5 transition-colors ${
        isOver ? 'bg-[var(--color-brand-50)] ring-1 ring-inset ring-[var(--color-brand-400)]' : 'bg-[var(--color-cream)]'
      }`}
    >
      {avisos.length === 0 && (
        <div className="grid flex-1 place-items-center text-[10px] uppercase tracking-wider text-[var(--color-text-mute)] opacity-0 group-hover:opacity-100">
          —
        </div>
      )}
      {avisos.map((a) => (
        <AvisoCard key={a.id} aviso={a} onOpen={onOpenAviso} />
      ))}
    </div>
  );
};

const WeekGrid = ({ tecnicos, days, avisosByCell, onOpenAviso, onDayClick }: WeekGridProps) => {
  const today = new Date();

  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm">
      <div
        className="grid"
        style={{ gridTemplateColumns: 'minmax(120px, 180px) repeat(7, minmax(0, 1fr))' }}
      >
        {/* Header row */}
        <div className="sticky left-0 z-10 border-b border-r border-[var(--color-border)] bg-[var(--color-cream-2)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--color-text-soft)]">
          Técnico
        </div>
        {days.map((d, idx) => {
          const isToday = isSameDay(d, today);
          const clickable = !!onDayClick;
          const baseCls = `border-b border-r border-[var(--color-border)] px-3 py-2 text-left transition-colors ${
            isToday ? 'bg-[var(--color-brand-50)]' : 'bg-[var(--color-cream-2)]'
          }`;
          const content = (
            <>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-text-mute)]">
                {DAY_LABELS[idx]}
              </div>
              <div
                className={`text-sm font-bold ${
                  isToday ? 'text-[var(--color-brand-700)]' : 'text-[var(--color-text)]'
                }`}
              >
                {d.getDate()}/{String(d.getMonth() + 1).padStart(2, '0')}
              </div>
            </>
          );
          return clickable ? (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onDayClick?.(d)}
              title="Ver este día en detalle"
              className={`${baseCls} hover:bg-[var(--color-brand-100)] focus-ring cursor-pointer`}
            >
              {content}
            </button>
          ) : (
            <div key={d.toISOString()} className={baseCls}>
              {content}
            </div>
          );
        })}

        {/* Technician rows */}
        {tecnicos.map((t) => (
          <RowFragment
            key={t.id}
            tecnico={t}
            days={days}
            avisosByCell={avisosByCell}
            onOpenAviso={onOpenAviso}
          />
        ))}
      </div>
    </div>
  );
};

interface RowProps {
  tecnico: Profile;
  days: Date[];
  avisosByCell: Map<string, AvisoWithRelations[]>;
  onOpenAviso?: (id: string) => void;
}

const RowFragment = ({ tecnico, days, avisosByCell, onOpenAviso }: RowProps) => {
  const nombreCompleto = `${tecnico.nombre}${tecnico.apellidos ? ` ${tecnico.apellidos}` : ''}`;
  const initial = tecnico.nombre.charAt(0).toUpperCase();
  return (
    <>
      <div className="sticky left-0 z-10 flex items-center gap-2 border-b border-r border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--color-brand-100)] text-xs font-bold text-[var(--color-brand-700)]">
          {initial}
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[var(--color-text)]">
            {nombreCompleto}
          </div>
          <div className="truncate text-[10px] uppercase tracking-wider text-[var(--color-text-mute)]">
            {tecnico.role}
          </div>
        </div>
      </div>
      {days.map((d) => {
        const fecha = ymd(d);
        const key = `${tecnico.id}|${fecha}`;
        const avisos = avisosByCell.get(key) ?? [];
        return (
          <Cell
            key={key}
            tecnicoId={tecnico.id}
            fecha={fecha}
            avisos={avisos}
            onOpenAviso={onOpenAviso}
          />
        );
      })}
    </>
  );
};

export default WeekGrid;
