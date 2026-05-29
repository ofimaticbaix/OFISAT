import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronDown, Loader2, X } from 'lucide-react';
import type {
  Aviso,
  AvisoModalidad,
  AvisoPrioridad,
  AvisoTipo,
} from '../../types/database';
import { logAvisoEditado, updateAviso } from '../../lib/db/avisos';

// Opciones idénticas a AvisoForm para mantener coherencia visual.
const tipoOpts: { value: AvisoTipo; label: string }[] = [
  { value: 'reparacion', label: 'Reparación' },
  { value: 'instalacion', label: 'Instalación' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'presupuesto', label: 'Presupuesto' },
  { value: 'urgencia', label: 'Urgencia' },
];

const prioridadOpts: { value: AvisoPrioridad; label: string }[] = [
  { value: 'baja', label: 'Baja' },
  { value: 'normal', label: 'Normal' },
  { value: 'alta', label: 'Alta' },
  { value: 'urgente', label: 'Urgente' },
];

const modalidadOpts: { value: AvisoModalidad; label: string }[] = [
  { value: 'facturable', label: 'Facturable' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'garantia', label: 'Garantía' },
];

// Schema = mismo subconjunto de campos editables que AvisoForm,
// pero SIN cliente_id (no permitimos cambiar el cliente de un aviso ya
// creado: implica reasignación, RLS, históricos, etc.).
const schema = z.object({
  descripcion: z.string().min(3, 'Mínimo 3 caracteres'),
  tipo: z.enum(['reparacion', 'instalacion', 'mantenimiento', 'presupuesto', 'urgencia']),
  modalidad: z.enum(['facturable', 'mantenimiento', 'garantia']),
  prioridad: z.enum(['baja', 'normal', 'alta', 'urgente']),
  marca: z.string().nullable().optional(),
  modelo: z.string().nullable().optional(),
  numero_serie: z.string().nullable().optional(),
  fecha_prevista: z.string().nullable().optional(),
  direccion_servicio: z.string().nullable().optional(),
  poblacion_servicio: z.string().nullable().optional(),
  cp_servicio: z.string().nullable().optional(),
  observaciones_internas: z.string().nullable().optional(),
  trabajo_realizado: z.string().nullable().optional(),
  materiales_usados: z.string().nullable().optional(),
});

type FormValues = z.infer<typeof schema>;

interface Props {
  // Mount/unmount controlled por el padre (key={aviso.id} + render condicional)
  // para que cada apertura sea una instancia fresca: defaultValues capturan el
  // aviso actual, submitError empieza en null, sin necesidad de useEffect de
  // sincronización (que dispararía el lint react-hooks/set-state-in-effect).
  aviso: Aviso;
  orgId: string;
  userId: string;
  onClose: () => void;
  /** Llamado tras guardar OK. El padre debe re-fetchear (no hacemos merge
   *  superficial: updateAviso devuelve la fila sin relaciones, lo que
   *  pisaría joins como `cliente` o `tecnico_principal`). */
  onSaved: () => void;
}

// Convierte cadenas vacías a null para que Supabase guarde NULL,
// no '' (cosa que rompe búsquedas / filtros).
const emptyToNull = (s: string | null | undefined): string | null => {
  if (s === null || s === undefined) return null;
  const t = s.trim();
  return t === '' ? null : t;
};

// Supabase-js v2 lanza `PostgrestError`, que NO es subclase de Error.
// Sin esto el `err instanceof Error` falla y el usuario sólo ve el
// fallback genérico — perdemos la información útil tipo PGRST204
// "column not found" o cualquier otro error del backend.
const extractErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const m = (err as { message: unknown }).message;
    if (typeof m === 'string' && m.length > 0) return m;
  }
  return fallback;
};

const EditarAvisoModal = ({ aviso, orgId, userId, onClose, onSaved }: Props) => {
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    descripcion: true,
    tipo: true,
    ejecucion: true, // trabajo + materiales, abierto por defecto: es el uso diario
    equipo: false,
    fecha: false,
    direccion: false,
    observaciones: false,
  });

  const {
    control,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      descripcion: aviso.descripcion,
      tipo: aviso.tipo,
      modalidad: aviso.modalidad,
      prioridad: aviso.prioridad,
      marca: aviso.marca,
      modelo: aviso.modelo,
      numero_serie: aviso.numero_serie,
      fecha_prevista: aviso.fecha_prevista ? aviso.fecha_prevista.slice(0, 10) : null,
      direccion_servicio: aviso.direccion_servicio,
      poblacion_servicio: aviso.poblacion_servicio,
      cp_servicio: aviso.cp_servicio,
      observaciones_internas: aviso.observaciones_internas,
      trabajo_realizado: aviso.trabajo_realizado,
      materiales_usados: aviso.materiales_usados,
    },
  });

  // Pide confirmación si hay cambios pendientes antes de descartar.
  // Centralizado para Escape, backdrop click y botón X. Devuelve true si
  // se debe cerrar, false si el usuario canceló.
  const requestClose = useCallback((): boolean => {
    if (submitting) return false;
    if (isDirty) {
      // TODO: reemplazar por modal de confirmación cuando exista un primitivo compartido.
      const ok = window.confirm('Tienes cambios sin guardar. ¿Cerrar de todas formas?');
      if (!ok) return false;
    }
    onClose();
    return true;
  }, [submitting, isDirty, onClose]);

  // Cerrar con Escape — el modal sólo se monta cuando el padre quiere mostrarlo.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestClose]);

  // A11y: enfocar la descripción al abrir el modal (es lo que el usuario
  // editará más veces). Se llama una sola vez gracias al mount fresco
  // controlado por el padre con key={aviso.id}.
  const descripcionRef = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    queueMicrotask(() => descripcionRef.current?.focus());
  }, []);

  const toggle = (k: string) => setOpenSections((p) => ({ ...p, [k]: !p[k] }));

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const candidate: Partial<Aviso> = {
        descripcion: values.descripcion.trim(),
        tipo: values.tipo,
        modalidad: values.modalidad,
        prioridad: values.prioridad,
        marca: emptyToNull(values.marca),
        modelo: emptyToNull(values.modelo),
        numero_serie: emptyToNull(values.numero_serie),
        fecha_prevista: emptyToNull(values.fecha_prevista),
        direccion_servicio: emptyToNull(values.direccion_servicio),
        poblacion_servicio: emptyToNull(values.poblacion_servicio),
        cp_servicio: emptyToNull(values.cp_servicio),
        observaciones_internas: emptyToNull(values.observaciones_internas),
        trabajo_realizado: emptyToNull(values.trabajo_realizado),
        materiales_usados: emptyToNull(values.materiales_usados),
      };

      // Normalizaciones para diffing:
      //   - null y undefined se igualan a null (evita falsos cambios "null→undefined").
      //   - fecha_prevista (timestamptz en BD) se compara por YYYY-MM-DD.
      //   - cualquier string se trimea y "" se convierte a null, alineado con
      //     lo que `emptyToNull` ya hace al persistir.
      const normalizeForCompare = (k: keyof Aviso, v: unknown): unknown => {
        if (v == null) return null;
        if (k === 'fecha_prevista' && typeof v === 'string') return v.slice(0, 10);
        if (typeof v === 'string') {
          const t = v.trim();
          return t === '' ? null : t;
        }
        return v;
      };

      // Construir el patch SÓLO con los campos que han cambiado:
      //   1. Si una columna aún no está en la BD (deploy del FE antes
      //      que la migración) y el usuario no la ha tocado, no se
      //      incluye en el PATCH y la save no falla con PGRST204.
      //   2. Reduce ruido en updated_at/triggers y minimiza el riesgo
      //      de pisar cambios concurrentes.
      const patch: Partial<Aviso> = {};
      const changedFields: (keyof Aviso)[] = [];
      for (const k of Object.keys(candidate) as (keyof Aviso)[]) {
        const before = normalizeForCompare(k, aviso[k]);
        const after = normalizeForCompare(k, candidate[k]);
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
      // Log no bloqueante: si falla la auditoría no revertimos el save.
      try {
        await logAvisoEditado(aviso.id, orgId, userId, changedFields as string[]);
      } catch (e) {
        // Auditoría best-effort: no revertimos el save por un fallo de log.
        console.warn('No se pudo registrar el evento de edición:', e);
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
      aria-labelledby="editar-aviso-title"
      onClick={() => {
        requestClose();
      }}
    >
      <div
        className="bg-[var(--color-surface)] w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl shadow-xl max-h-[95vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <h2 id="editar-aviso-title" className="text-lg font-bold">
              Editar aviso
            </h2>
            <p className="text-xs text-[var(--color-text-mute)] mt-0.5 font-mono">
              {aviso.serie}-{aviso.numero}
            </p>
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

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {/* Descripción */}
          <Section
            title="Descripción del trabajo"
            open={openSections.descripcion}
            onToggle={() => toggle('descripcion')}
            required
            error={errors.descripcion?.message}
          >
            <Controller
              name="descripcion"
              control={control}
              render={({ field }) => (
                <textarea
                  {...field}
                  ref={(el) => {
                    field.ref(el);
                    descripcionRef.current = el;
                  }}
                  value={field.value ?? ''}
                  rows={4}
                  placeholder="Describe el problema o servicio solicitado…"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </Section>

          {/* Tipo + modalidad + prioridad */}
          <Section
            title="Tipo, modalidad y prioridad"
            open={openSections.tipo}
            onToggle={() => toggle('tipo')}
            required
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">
                  Tipo
                </label>
                <Controller
                  name="tipo"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {tipoOpts.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">
                  Modalidad
                </label>
                <Controller
                  name="modalidad"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {modalidadOpts.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">
                  Prioridad
                </label>
                <Controller
                  name="prioridad"
                  control={control}
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                    >
                      {prioridadOpts.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  )}
                />
              </div>
            </div>
          </Section>

          {/* Trabajo realizado + Materiales — el binomio diario del técnico */}
          <Section
            title="Trabajo realizado y materiales"
            open={openSections.ejecucion}
            onToggle={() => toggle('ejecucion')}
          >
            <div className="space-y-3">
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
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value || null)}
                      rows={4}
                      placeholder="Ej: Cambio de filtro, recarga de gas, ajuste de presión."
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                    />
                  )}
                />
              </div>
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
                      rows={4}
                      placeholder="Ej: 1× filtro Daikin DX-203, 250g refrigerante R-410A, 2m manguera 3/8."
                      className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                    />
                  )}
                />
              </div>
            </div>
          </Section>

          {/* Equipo */}
          <Section
            title="Máquina / Equipo"
            open={openSections.equipo}
            onToggle={() => toggle('equipo')}
          >
            <p className="mb-3 text-xs text-[var(--color-text-mute)]">
              Para vincular este aviso a una máquina concreta de la ficha del cliente, cambia la
              máquina desde la ficha del cliente. Aquí puedes editar los datos manuales.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field control={control} name="marca" label="Marca" />
              <Field control={control} name="modelo" label="Modelo" />
              <Field control={control} name="numero_serie" label="Nº serie" mono />
            </div>
          </Section>

          {/* Fecha prevista */}
          <Section
            title="Fecha prevista"
            open={openSections.fecha}
            onToggle={() => toggle('fecha')}
          >
            <Controller
              name="fecha_prevista"
              control={control}
              render={({ field }) => (
                <input
                  type="date"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none"
                />
              )}
            />
          </Section>

          {/* Dirección */}
          <Section
            title="Dirección del servicio"
            open={openSections.direccion}
            onToggle={() => toggle('direccion')}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-3">
                <Field control={control} name="direccion_servicio" label="Dirección" />
              </div>
              <Field control={control} name="poblacion_servicio" label="Población" />
              <Field control={control} name="cp_servicio" label="Código postal" />
            </div>
          </Section>

          {/* Observaciones internas */}
          <Section
            title="Observaciones internas"
            open={openSections.observaciones}
            onToggle={() => toggle('observaciones')}
          >
            <Controller
              name="observaciones_internas"
              control={control}
              render={({ field }) => (
                <textarea
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  rows={3}
                  placeholder="Notas internas (no se imprimen en el parte)…"
                  className="w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none resize-y"
                />
              )}
            />
          </Section>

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
            Guardar cambios
          </button>
        </footer>
      </div>
    </div>
  );
};

interface SectionProps {
  title: string;
  open: boolean;
  required?: boolean;
  error?: string;
  onToggle: () => void;
  children: React.ReactNode;
}
const Section = ({ title, open, required, error, onToggle, children }: SectionProps) => (
  <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-cream)] overflow-hidden">
    <button
      type="button"
      onClick={onToggle}
      className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[var(--color-cream-2)] transition-colors focus-ring"
      aria-expanded={open}
    >
      <span className="font-semibold text-sm">
        {title}
        {required && <span className="text-[var(--color-danger)] ml-1">*</span>}
      </span>
      <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
    {open && (
      <div className="px-4 pb-4 pt-1">
        {children}
        {error && <p className="mt-1.5 text-xs text-[var(--color-danger)] font-medium">{error}</p>}
      </div>
    )}
  </div>
);

type EditableTextField =
  | 'marca'
  | 'modelo'
  | 'numero_serie'
  | 'direccion_servicio'
  | 'poblacion_servicio'
  | 'cp_servicio';

interface FieldProps {
  control: ReturnType<typeof useForm<FormValues>>['control'];
  name: EditableTextField;
  label: string;
  mono?: boolean;
}
const Field = ({ control, name, label, mono }: FieldProps) => (
  <div>
    <label className="block text-xs font-semibold text-[var(--color-text-soft)] mb-1.5">
      {label}
    </label>
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <input
          type="text"
          value={field.value ?? ''}
          onChange={(e) => field.onChange(e.target.value || null)}
          className={`w-full px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm focus-ring focus:border-[var(--color-brand-400)] outline-none ${
            mono ? 'font-mono' : ''
          }`}
        />
      )}
    />
  </div>
);

export default EditarAvisoModal;
