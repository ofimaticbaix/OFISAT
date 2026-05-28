import { useEffect, useState } from 'react';
import { X, Loader2, Search } from 'lucide-react';
import type { Profile } from '../../types/database';

interface Props {
  open: boolean;
  tecnicos: Profile[];
  initialSelected?: string | null;
  title?: string;
  onClose: () => void;
  onConfirm: (tecnicoId: string) => Promise<void> | void;
}

const AsignarTecnicoModal = ({
  open,
  tecnicos,
  initialSelected,
  title = 'Asignar técnico',
  onClose,
  onConfirm,
}: Props) => {
  const [selected, setSelected] = useState<string | null>(initialSelected ?? null);
  const [search, setSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelected(initialSelected ?? null);
      setSearch('');
      setErr(null);
    }
  }, [open, initialSelected]);

  if (!open) return null;

  const filtered = tecnicos.filter((t) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      t.nombre.toLowerCase().includes(q) ||
      (t.apellidos ?? '').toLowerCase().includes(q) ||
      t.email.toLowerCase().includes(q)
    );
  });

  const confirm = async () => {
    if (!selected) {
      setErr('Selecciona un técnico');
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      await onConfirm(selected);
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Error al asignar');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-[var(--color-surface)] w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] p-1 rounded focus-ring"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="px-5 py-3 border-b border-[var(--color-border)]">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
            <input
              type="text"
              placeholder="Buscar técnico…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 py-2">
          {filtered.length === 0 && (
            <div className="text-center py-8 text-[var(--color-text-mute)] text-sm">
              No hay técnicos que coincidan.
            </div>
          )}
          <ul className="space-y-1">
            {filtered.map((t) => {
              const isSel = selected === t.id;
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(t.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                      isSel
                        ? 'bg-[var(--color-brand-50)] border border-[var(--color-brand-400)]'
                        : 'border border-transparent hover:bg-[var(--color-cream-2)]'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
                      {t.nombre[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-sm truncate">
                        {t.nombre}{t.apellidos ? ` ${t.apellidos}` : ''}
                      </div>
                      <div className="text-xs text-[var(--color-text-mute)] truncate">{t.email}</div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--color-cream-3)] text-[var(--color-text-soft)] font-semibold capitalize">
                      {t.role}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {err && (
          <div className="mx-5 mb-3 rounded-lg bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-3 py-2 text-sm">
            {err}
          </div>
        )}

        <footer className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] text-sm font-semibold focus-ring"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirm}
            disabled={submitting || !selected}
            className="brand-gradient text-white px-5 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed focus-ring"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Confirmar
          </button>
        </footer>
      </div>
    </div>
  );
};

export default AsignarTecnicoModal;
