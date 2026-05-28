import { AlertTriangle } from 'lucide-react';
import type { AvisoPrioridad } from '../../types/database';

interface Props {
  prioridad: AvisoPrioridad;
  size?: 'sm' | 'md';
}

const labels: Record<AvisoPrioridad, string> = {
  baja: 'Baja',
  normal: 'Normal',
  alta: 'Alta',
  urgente: 'Urgente',
};

const styles: Record<AvisoPrioridad, { bg: string; fg: string }> = {
  baja: { bg: 'var(--color-cream-3)', fg: 'var(--color-text-soft)' },
  normal: { bg: 'var(--color-info-soft)', fg: 'var(--color-info)' },
  alta: { bg: 'var(--color-warning-soft)', fg: 'var(--color-warning)' },
  urgente: { bg: 'var(--color-danger-soft)', fg: 'var(--color-danger)' },
};

const PrioridadBadge = ({ prioridad, size = 'sm' }: Props) => {
  const s = styles[prioridad];
  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';
  return (
    <span
      className={`inline-flex items-center gap-1 font-semibold rounded-full whitespace-nowrap ${pad}`}
      style={{ backgroundColor: s.bg, color: s.fg }}
    >
      {prioridad === 'urgente' && <AlertTriangle className="w-3 h-3" strokeWidth={2.5} />}
      {labels[prioridad]}
    </span>
  );
};

export default PrioridadBadge;
