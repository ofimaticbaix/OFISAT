import { useDroppable } from '@dnd-kit/core';
import { ClipboardList } from 'lucide-react';
import type { AvisoWithRelations } from '../../lib/db/avisos';
import AvisoCard from './AvisoCard';

interface UnassignedRowProps {
  avisos: AvisoWithRelations[];
  onOpenAviso?: (id: string) => void;
}

const UNASSIGNED_DROP_ID = 'cell::__unassigned__::__none__';

const UnassignedRow = ({ avisos, onOpenAviso }: UnassignedRowProps) => {
  const { isOver, setNodeRef } = useDroppable({
    id: UNASSIGNED_DROP_ID,
    data: { type: 'cell', tecnicoId: null, fecha: null },
  });

  return (
    <section
      ref={setNodeRef}
      className={`rounded-2xl border bg-[var(--color-surface)] shadow-sm transition-colors ${
        isOver
          ? 'border-[var(--color-brand-400)] ring-1 ring-[var(--color-brand-400)]'
          : 'border-[var(--color-border)]'
      }`}
    >
      <header className="flex items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-[var(--color-cream-3)] text-[var(--color-text-soft)]">
            <ClipboardList className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold tracking-tight text-[var(--color-text)]">
              Sin asignar
            </h2>
            <p className="text-[11px] text-[var(--color-text-mute)]">
              Arrastra a una celda para planificar
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--color-cream-3)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--color-text-soft)]">
          {avisos.length}
        </span>
      </header>
      <div className="overflow-x-auto p-3">
        {avisos.length === 0 ? (
          <div className="grid place-items-center py-6 text-center text-xs text-[var(--color-text-mute)]">
            Todo planificado. No hay avisos pendientes sin asignar.
          </div>
        ) : (
          <div className="flex min-w-min gap-2">
            {avisos.map((a) => (
              <div key={a.id} className="w-[220px] shrink-0">
                <AvisoCard aviso={a} onOpen={onOpenAviso} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default UnassignedRow;
