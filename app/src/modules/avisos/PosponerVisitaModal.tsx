import { useEffect, useState } from 'react';
import { CalendarClock, Loader2, X } from 'lucide-react';

interface PosponerVisitaModalProps {
  open: boolean;
  onClose: () => void;
  /** Fecha actual del aviso (ISO YYYY-MM-DD), si la tiene */
  fechaActual?: string | null;
  onConfirm: (nuevaFecha: string, motivo: string | null) => Promise<void>;
}

const tomorrow = (): string => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
};

const PosponerVisitaModal = ({ open, onClose, fechaActual, onConfirm }: PosponerVisitaModalProps) => {
  const [fecha, setFecha] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      // Si la fecha actual es hoy o pasada, sugerimos mañana
      const hoy = new Date().toISOString().slice(0, 10);
      const sugerencia = fechaActual && fechaActual > hoy ? fechaActual : tomorrow();
      setFecha(sugerencia);
      setMotivo('');
      setError(null);
    }
  }, [open, fechaActual]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const hoy = new Date().toISOString().slice(0, 10);
    if (!fecha) {
      setError('Selecciona una fecha');
      return;
    }
    if (fecha < hoy) {
      setError('La fecha debe ser hoy o posterior');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(fecha, motivo.trim() || null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo posponer la visita');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4 fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="posponer-title"
    >
      <button
        type="button"
        aria-label="Cerrar"
        onClick={onClose}
        className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px]"
      />
      <form
        onSubmit={handleSubmit}
        className="relative w-full max-w-lg card p-0 overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="flex items-start justify-between gap-4 p-6 border-b border-[var(--color-border)]">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 grid place-items-center rounded-lg bg-[var(--color-warning-soft)] text-[var(--color-warning)] shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="posponer-title" className="text-lg font-bold">
                Posponer visita
              </h2>
              <p className="text-sm text-[var(--color-text-soft)] mt-1">
                El aviso vuelve a "Asignado" y aparece en la agenda de la nueva fecha.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 w-9 h-9 grid place-items-center rounded-lg hover:bg-[var(--color-cream-2)] focus-ring text-[var(--color-text-soft)]"
            aria-label="Cerrar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto">
          <label className="block">
            <span className="block text-sm font-semibold mb-1.5">
              Nueva fecha <span className="text-[var(--color-danger)]">*</span>
            </span>
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              min={new Date().toISOString().slice(0, 10)}
              autoFocus
            />
          </label>

          <label className="block">
            <span className="block text-sm font-semibold mb-1.5">Motivo (opcional)</span>
            <textarea
              rows={3}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: Falta pieza. Aviso al cliente, vuelvo el jueves a las 10:00."
            />
          </label>

          {error && (
            <div className="text-sm text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/30 rounded-lg px-3 py-2">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-[var(--color-border)] bg-[var(--color-cream-2)]/40">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-lg border border-[var(--color-border-2)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] text-sm font-semibold focus-ring disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[var(--color-warning)] text-white text-sm font-semibold hover:opacity-90 focus-ring disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarClock className="w-4 h-4" />}
            Posponer
          </button>
        </div>
      </form>
    </div>
  );
};

export default PosponerVisitaModal;
