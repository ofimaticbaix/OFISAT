import { useEffect, useState } from 'react';
import { Loader2, MessageSquarePlus, X } from 'lucide-react';

interface ComentarioModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (mensaje: string) => Promise<void>;
}

const ComentarioModal = ({ open, onClose, onConfirm }: ComentarioModalProps) => {
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setMensaje('');
      setError(null);
    }
  }, [open]);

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
    const trimmed = mensaje.trim();
    if (trimmed.length < 3) {
      setError('Escribe al menos 3 caracteres.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(trimmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el comentario');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4 fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comentario-title"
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
            <div className="w-10 h-10 grid place-items-center rounded-lg bg-[var(--color-info-soft)] text-[var(--color-info)] shrink-0">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="comentario-title" className="text-lg font-bold">
                Añadir comentario
              </h2>
              <p className="text-sm text-[var(--color-text-soft)] mt-1">
                Una nota interna sobre la visita. Queda en el historial.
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
            <span className="block text-sm font-semibold mb-1.5">Mensaje</span>
            <textarea
              rows={5}
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Ej: Cambié bomba. Necesito junta GP-12 para terminar. Vuelvo el jueves."
              autoFocus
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
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg brand-gradient text-white text-sm font-semibold hover:opacity-95 focus-ring disabled:opacity-50"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquarePlus className="w-4 h-4" />}
            Guardar comentario
          </button>
        </div>
      </form>
    </div>
  );
};

export default ComentarioModal;
