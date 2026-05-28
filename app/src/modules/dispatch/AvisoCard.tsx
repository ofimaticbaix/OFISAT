import { useDraggable } from '@dnd-kit/core';
import { AlertTriangle, Clock, GripVertical } from 'lucide-react';
import type { AvisoWithRelations } from '../../lib/db/avisos';

interface AvisoCardProps {
  aviso: AvisoWithRelations;
  /** When true, render a slightly lifted version (used as drag overlay). */
  overlay?: boolean;
  /** Optional click handler for opening detail. */
  onOpen?: (id: string) => void;
}

const estadoColorVar = (estado: AvisoWithRelations['estado']): string => {
  switch (estado) {
    case 'pendiente':
      return 'var(--color-aviso-pendiente)';
    case 'asignado':
      return 'var(--color-aviso-asignado)';
    case 'en_curso':
      return 'var(--color-aviso-en-curso)';
    case 'completado':
      return 'var(--color-aviso-completado)';
    case 'facturado':
      return 'var(--color-aviso-facturado)';
    case 'cancelado':
      return 'var(--color-aviso-cancelado)';
    default:
      return 'var(--color-aviso-pendiente)';
  }
};

const formatHora = (hora: string | null): string | null => {
  if (!hora) return null;
  // hora_inicio puede venir como timestamp ISO o como "HH:MM:SS"
  if (/^\d{2}:\d{2}/.test(hora)) return hora.slice(0, 5);
  const d = new Date(hora);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
};

const AvisoCard = ({ aviso, overlay = false, onOpen }: AvisoCardProps) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: aviso.id,
    data: {
      type: 'aviso',
      avisoId: aviso.id,
      currentTecnicoId: aviso.tecnico_id_principal,
      currentFecha: aviso.fecha_prevista,
    },
  });

  const style: React.CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
    opacity: isDragging ? 0.35 : 1,
  };

  const cliente = aviso.cliente?.razon_social ?? 'Sin cliente';
  const numero = `${aviso.serie}-${String(aviso.numero).padStart(4, '0')}`;
  const hora = formatHora(aviso.hora_inicio);
  const prioritario = aviso.prioridad === 'alta' || aviso.prioridad === 'urgente';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-xs shadow-sm transition-shadow ${
        overlay ? 'shadow-lg ring-2 ring-[var(--color-brand-400)]' : 'hover:shadow'
      }`}
    >
      <div className="flex items-start gap-1.5">
        <button
          type="button"
          aria-label="Mover aviso"
          className="mt-0.5 cursor-grab touch-none text-[var(--color-text-mute)] hover:text-[var(--color-text-soft)] active:cursor-grabbing"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: estadoColorVar(aviso.estado) }}
              aria-hidden
            />
            <span className="font-mono text-[10px] font-semibold text-[var(--color-text-soft)]">
              {numero}
            </span>
            {prioritario && (
              <AlertTriangle
                className="h-3 w-3 text-[var(--color-danger)]"
                aria-label={`Prioridad ${aviso.prioridad}`}
              />
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpen?.(aviso.id)}
            className="mt-0.5 block w-full truncate text-left text-[11px] font-semibold text-[var(--color-text)] hover:text-[var(--color-brand-700)] focus:outline-none"
            title={cliente}
          >
            {cliente}
          </button>
          {hora && (
            <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] text-[var(--color-text-mute)]">
              <Clock className="h-2.5 w-2.5" />
              {hora}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AvisoCard;
