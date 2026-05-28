import { Calendar, ChevronLeft, ChevronRight, Filter } from 'lucide-react';

interface WeekHeaderProps {
  weekStart: Date;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  showCompletados: boolean;
  onToggleCompletados: () => void;
}

const formatDateES = (d: Date): string =>
  d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });

const WeekHeader = ({
  weekStart,
  onPrev,
  onNext,
  onToday,
  showCompletados,
  onToggleCompletados,
}: WeekHeaderProps) => {
  return (
    <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)]">
          <Calendar className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            Planificación
          </h1>
          <p className="text-sm text-[var(--color-text-soft)]">
            Semana del {formatDateES(weekStart)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onToggleCompletados}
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

        <div className="flex items-center overflow-hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
          <button
            type="button"
            onClick={onPrev}
            className="focus-ring inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]"
            aria-label="Semana anterior"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Semana anterior
          </button>
          <button
            type="button"
            onClick={onToday}
            className="focus-ring border-x border-[var(--color-border)] px-3 py-1.5 text-xs font-semibold text-[var(--color-brand-700)] hover:bg-[var(--color-cream-2)]"
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={onNext}
            className="focus-ring inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[var(--color-text-soft)] hover:bg-[var(--color-cream-2)]"
            aria-label="Semana siguiente"
          >
            Semana siguiente
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default WeekHeader;
