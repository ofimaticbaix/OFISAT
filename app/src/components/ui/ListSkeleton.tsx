interface ListSkeletonProps {
  /** Filas a renderizar en desktop. */
  rows?: number;
  /** Si true, muestra también la versión mobile (cards). */
  mobile?: boolean;
}

/**
 * Skeleton unificado para listas tipo tabla+cards.
 * Mismo tono y ritmo de animación en todas las páginas.
 */
const ListSkeleton = ({ rows = 6, mobile = true }: ListSkeletonProps) => (
  <div className="space-y-3" aria-busy="true" aria-label="Cargando">
    {/* Desktop: tabla simulada */}
    <div className="hidden md:block card overflow-hidden">
      <div className="bg-[var(--color-cream-2)]/70 h-11" />
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="border-t border-[var(--color-border)] px-4 py-4 flex items-center gap-4 animate-pulse"
        >
          <div className="h-4 w-48 bg-[var(--color-cream-3)] rounded" />
          <div className="h-4 w-24 bg-[var(--color-cream-2)] rounded" />
          <div className="h-4 w-32 bg-[var(--color-cream-2)] rounded" />
          <div className="h-4 w-28 bg-[var(--color-cream-2)] rounded" />
          <div className="flex-1" />
          <div className="h-4 w-6 bg-[var(--color-cream-2)] rounded" />
        </div>
      ))}
    </div>

    {/* Mobile: cards simuladas */}
    {mobile && (
      <div className="md:hidden space-y-3">
        {Array.from({ length: Math.min(rows, 4) }).map((_, i) => (
          <div key={i} className="card p-4 animate-pulse">
            <div className="h-4 w-40 bg-[var(--color-cream-3)] rounded" />
            <div className="h-3 w-24 bg-[var(--color-cream-2)] rounded mt-2" />
            <div className="space-y-1.5 mt-3">
              <div className="h-3 w-32 bg-[var(--color-cream-2)] rounded" />
              <div className="h-3 w-28 bg-[var(--color-cream-2)] rounded" />
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

export default ListSkeleton;
