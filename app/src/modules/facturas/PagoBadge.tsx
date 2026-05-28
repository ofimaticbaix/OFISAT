interface PagoBadgeProps {
  pagada: boolean;
}

const PagoBadge = ({ pagada }: PagoBadgeProps) => (
  <span
    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${
      pagada
        ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
        : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
    }`}
  >
    <span
      className="w-1.5 h-1.5 rounded-full"
      style={{
        backgroundColor: pagada ? 'var(--color-success)' : 'var(--color-warning)',
      }}
      aria-hidden
    />
    {pagada ? 'Pagada' : 'Pendiente'}
  </span>
);

export default PagoBadge;
