import type { AvisoEstado } from '../../types/database';

interface Props {
  estado: AvisoEstado;
  size?: 'sm' | 'md';
}

const labels: Record<AvisoEstado, string> = {
  pendiente: 'Pendiente',
  asignado: 'Asignado',
  en_curso: 'En curso',
  completado: 'Completado',
  facturado: 'Facturado',
  cancelado: 'Cancelado',
};

const styles: Record<AvisoEstado, { bg: string; fg: string }> = {
  pendiente: { bg: 'var(--color-cream-3)', fg: 'var(--color-text-soft)' },
  asignado: { bg: 'var(--color-info-soft)', fg: 'var(--color-info)' },
  en_curso: { bg: 'var(--color-warning-soft)', fg: 'var(--color-warning)' },
  completado: { bg: 'var(--color-success-soft)', fg: 'var(--color-success)' },
  facturado: { bg: 'var(--color-purple-soft)', fg: 'var(--color-purple)' },
  cancelado: { bg: 'var(--color-cream-3)', fg: 'var(--color-text-mute)' },
};

const EstadoBadge = ({ estado, size = 'sm' }: Props) => {
  const s = styles[estado];
  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-sm';
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold rounded-full whitespace-nowrap ${pad}`}
      style={{ backgroundColor: s.bg, color: s.fg }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: s.fg }}
        aria-hidden
      />
      {labels[estado]}
    </span>
  );
};

export default EstadoBadge;
