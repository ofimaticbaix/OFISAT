import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ClipboardPen, Loader2, X } from 'lucide-react';
import type { Aviso } from '../../types/database';
import { logAvisoEditado, updateAviso } from '../../lib/db/avisos';

// Schema: only the three free-text report fields. All optional/nullable,
// because amending a closed aviso may leave a field untouched (or even
// blanked back to null if a typo was the only content).
const schema = z.object({
  trabajo_realizado: z.string().nullable().optional(),
  materiales_usados: z.string().nullable().optional(),
  observaciones_internas: z.string().nullable().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  // Parent controls mount/unmount with key={aviso.id} + conditional render,
  // so each open is a fresh instance: defaultValues capture the current
  // aviso snapshot, submitError starts null, no useEffect sync needed.
  aviso: Aviso;
  orgId: string;
  userId: string;
  onClose: () => void;
  /** Called after a successful save. Parent should re-fetch the aviso
   *  (updateAviso returns the row without joins, so a shallow merge
   *  would clobber `cliente`, `tecnico_principal`, etc.). */
  onSaved: () => void;
}

// Convert empty strings to null so Supabase persists NULL, not ''.
const emptyToNull = (s: string | null | undefined): string | null => {
  if (s === null || s === undefined) return null;
  const t = s.trim();
  return t === '' ? null : t;
};

// supabase-js v2 throws PostgrestError, which is NOT a subclass of Error.
// Without this unwrap the user only sees the generic fallback and we
// lose details like PGRST204 "column not found".
const extractErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return fallback;
};

// Normalize a value for diffing against the stored aviso. Strings get
// trimmed and '' becomes null, mirroring what emptyToNull persists, so
// a trailing space in the DB doesn't produce a spurious audit entry.
const normalizeForCompare = (v: unknown): unknown => {
  if (v == null) return null;
  if (typeof v === 'string') {
    const t = v.trim();
    return t === '' ? null : t;
  }
  return v;
};

const EditarInformeModal = ({ aviso, orgId, userId, onClose, onSaved }: Props) => {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      trabajo_realizado: aviso.trabajo_realizado,
      materiales_usados: aviso.materiales_usados,
      observaciones_internas: aviso.observaciones_internas,
    },
  });

  // Centralized close request: confirms on dirty form, no-ops while
  // submitting. Returns true if the caller should consider the modal
  // closed (it always calls onClose itself when it returns true).
  const requestClose = useCallback((): boolean => {
    if (submitting) return false;
    if (isDirty) {
      // TODO: replace with shared confirm primitive when available.
      const ok = window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?');
      if (!ok) return false;
    }
    onClose();
    return true;
  }, [submitting, isDirty, onClose]);

  // Close with Escape.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose]);

  // A11y: autofocus trabajo_realizado (the most-edited field after closure).
  // Mount is fresh thanks to parent's key={aviso.id}, so this fires once.
  const trabajoRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    queueMicrotask(() => trabajoRef.current?.focus());
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const candidate: Partial<Aviso> = {
        trabajo_realizado: emptyToNull(values.trabajo_realizado),
        materiales_usados: emptyToNull(values.materiales_usados),
        observaciones_internas: emptyToNull(values.observaciones_internas),
      };

      // Construir el patch SÓLO con los campos que han cambiado. Hace
      // dos cosas a la vez:
      //   1. Cuando una columna nueva aún no está en la BD (deploy del
      //      FE antes de la migración), si el usuario no toca ese
      //      campo el PATCH no la incluye y la save no falla.
      //   2. Reduce ruido en updated_at / triggers / cambios concurrentes.
      const patch: Partial<Aviso> = {};
      const changedFields: (keyof Aviso)[] = [];
      for (const k of Object.keys(candidate) as (keyof Aviso)[]) {
        const before = normalizeForCompare(aviso[k]);
        const after = normalizeForCompare(candidate[k]);
        if (before !== after) {
          (patch as Record<string, unknown>)[k] = candidate[k];
          changedFields.push(k);
        }
      }

      if (changedFields.length === 0) {
        onSaved();
        return;
      }

      await updateAviso(aviso.id, patch);
      // Best-effort audit log: don't revert the save on log failure.
      // No estado_cambiado event here — this modal never touches estado.
      try {
        await logAvisoEditado(aviso.id, orgId, userId, changedFields as string[]);
      } catch (e) {
        console.warn('No se pudo registrar el evento de edición del informe:', e);
      }
      onSaved();
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Error al guardar los cambios'));
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="editar-informe-title"
      onClick={() => {
        requestClose();
      }}
    >
      <div
        className="bg-[var(--color-surface)] w-full sm:max-w-xl sm:rounded-2xl rounded-t-2xl shadow-xl max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div className="flex items-start gap-2.5">
            <ClipboardPen className="w-5 h-5 mt-0.5 text-[var(--color-brand-700)] shrink-0" />
            <div>
              <h2 id="editar-informe-title" className="text-lg font-bold">
                Editar informe
              </h2>
              <p className="text-xs text-[var(--color-text-mute)] mt-0.5 font-mono">
                {aviso.serie}-{aviso.numero}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => requestClose()}
            disabled={submitting}
            className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] rounded-lg p-1 focus-ring disabled:opacity-50"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Trabajo realizado */}
          <div>
            <label
              htmlFor="trabajo_realizado"
              className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5"
            >
              Trabajo realizado
              <span className="text-[10px] font-normal text-[var(--color-text-mute)] ml-2">
                Qué se ha hecho en la intervención
              </span>
            </label>
            <Controller
              name="trabajo_realizado"
              control={control}
              render={({ field }) => (
                <textarea
                  id="trabajo_realizado"
                  ref={(el) => {
                    field.ref(el);
                    trabajoRef.current = el;
                  }}
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  onBlur={field.onBlur}
                  name={field.name}
                  rows={5}
                  placeholder="Ej: Cambio de filtro, recarga de gas, ajuste de presión."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </div>

          {/* Materiales utilizados */}
          <div>
            <label
              htmlFor="materiales_usados"
              className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5"
            >
              Materiales utilizados
              <span className="text-[10px] font-normal text-[var(--color-text-mute)] ml-2">
                Para tener constancia (la facturación va en Líneas)
              </span>
            </label>
            <Controller
              name="materiales_usados"
              control={control}
              render={({ field }) => (
                <textarea
                  id="materiales_usados"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  onBlur={field.onBlur}
                  name={field.name}
                  rows={4}
                  placeholder="Ej: 1× filtro Daikin DX-203, 250g refrigerante R-410A, 2m manguera 3/8."
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </div>

          {/* Observaciones internas */}
          <div>
            <label
              htmlFor="observaciones_internas"
              className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5"
            >
              Observaciones internas
              <span className="text-[10px] font-normal text-[var(--color-text-mute)] ml-2">
                No se imprimen en el parte
              </span>
            </label>
            <Controller
              name="observaciones_internas"
              control={control}
              render={({ field }) => (
                <textarea
                  id="observaciones_internas"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  onBlur={field.onBlur}
                  name={field.name}
                  rows={3}
                  placeholder="Notas internas (QA, supervisión, recordatorios)…"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </div>

          {submitError && (
            <div className="rounded-xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-3 py-2 text-sm">
              {submitError}
            </div>
          )}
        </form>

        <footer className="flex items-center justify-end gap-2 px-5 py-3 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={() => requestClose()}
            disabled={submitting}
            className="px-4 py-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-cream-2)] text-sm font-semibold focus-ring disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={submitting || !isDirty}
            className="brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-2"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Guardar
          </button>
        </footer>
      </div>
    </div>
  );
};

export default EditarInformeModal;
