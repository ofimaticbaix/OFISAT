import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

/**
 * Estado de error unificado. Mismo look en todas las listas y fichas.
 */
const ErrorState = ({
  title = 'No se pudieron cargar los datos',
  message,
  onRetry,
}: ErrorStateProps) => (
  <div className="card p-8 text-center space-y-4">
    <div className="mx-auto w-12 h-12 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] grid place-items-center">
      <AlertCircle className="w-6 h-6" strokeWidth={2.25} />
    </div>
    <div>
      <h3 className="font-bold">{title}</h3>
      <p className="text-sm text-[var(--color-text-soft)] mt-1 max-w-md mx-auto break-words">
        {message}
      </p>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[var(--color-border-2)] text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring"
      >
        <RefreshCw className="w-4 h-4" strokeWidth={2.5} />
        Reintentar
      </button>
    )}
  </div>
);

export default ErrorState;
