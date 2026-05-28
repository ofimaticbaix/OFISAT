import { useEffect, useState } from 'react';
import { useForm, type Resolver, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save, Search, X } from 'lucide-react';
import Modal from '../clientes/Modal';
import {
  maquinaFormSchema,
  maquinaToFormValues,
  DEFAULT_MAQUINA_FORM_VALUES,
  formValuesToInput,
  type MaquinaFormValues,
} from './schemas';
import { createMaquina, updateMaquina } from '../../lib/db/maquinas';
import { listClientes, getCliente } from '../../lib/db/clientes';
import type { Cliente, Maquina } from '../../types/database';

interface MaquinaFormProps {
  open: boolean;
  /** null = crear, Maquina = editar */
  target: Maquina | null;
  /** Cliente fijo (cuando se crea desde la ficha de un cliente). */
  fixedCliente?: Cliente | null;
  orgId: string | null;
  userId: string | null;
  onClose: () => void;
  onSaved: (maquina: Maquina, mode: 'create' | 'update') => void;
  onError: (message: string) => void;
}

const MaquinaForm = ({
  open,
  target,
  fixedCliente,
  orgId,
  userId,
  onClose,
  onSaved,
  onError,
}: MaquinaFormProps) => {
  const isEdit = !!target;
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isDirty },
  } = useForm<MaquinaFormValues>({
    resolver: zodResolver(maquinaFormSchema) as Resolver<MaquinaFormValues>,
    defaultValues: DEFAULT_MAQUINA_FORM_VALUES,
  });

  // Selector de cliente (autocompletado)
  const [clienteSearch, setClienteSearch] = useState('');
  const [clienteSugs, setClienteSugs] = useState<Cliente[]>([]);
  const [clienteSugOpen, setClienteSugOpen] = useState(false);
  const [clienteSel, setClienteSel] = useState<Cliente | null>(null);

  const clienteIdVal = watch('cliente_id');

  // Reset al abrir o cambiar target/fixedCliente
  useEffect(() => {
    if (!open) return;
    if (target) {
      reset(maquinaToFormValues(target));
      // Cargar cliente para mostrarlo en el chip
      void getCliente(target.cliente_id)
        .then((c) => setClienteSel(c))
        .catch(() => setClienteSel(null));
    } else if (fixedCliente) {
      reset({
        ...DEFAULT_MAQUINA_FORM_VALUES,
        cliente_id: fixedCliente.id,
        direccion: fixedCliente.direccion,
        poblacion: fixedCliente.poblacion,
        cp: fixedCliente.cp ?? '',
        tiene_mantenimiento: fixedCliente.tiene_mantenimiento,
      });
      setClienteSel(fixedCliente);
    } else {
      reset(DEFAULT_MAQUINA_FORM_VALUES);
      setClienteSel(null);
    }
    setClienteSearch('');
    setClienteSugs([]);
    setClienteSugOpen(false);
  }, [open, target, fixedCliente, reset]);

  // Buscar clientes con debounce
  useEffect(() => {
    if (!clienteSearch || clienteSearch.length < 2) {
      setClienteSugs([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const { rows } = await listClientes({ search: clienteSearch, limit: 8, archivado: false });
        if (!cancelled) setClienteSugs(rows);
      } catch {
        if (!cancelled) setClienteSugs([]);
      }
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [clienteSearch]);

  const selectCliente = async (c: Cliente) => {
    setClienteSel(c);
    setValue('cliente_id', c.id, { shouldValidate: true });
    setClienteSearch('');
    setClienteSugs([]);
    setClienteSugOpen(false);
    // Si la dirección/población están vacías, heredarlas del cliente
    try {
      const full = await getCliente(c.id);
      if (!watch('direccion')) setValue('direccion', full.direccion);
      if (!watch('poblacion')) setValue('poblacion', full.poblacion);
      if (!watch('cp')) setValue('cp', full.cp ?? '');
      // Heredar también el flag de mantenimiento si la máquina aún no se ha tocado
      if (!isEdit) setValue('tiene_mantenimiento', full.tiene_mantenimiento);
    } catch {
      // ignore
    }
  };

  const clearCliente = () => {
    if (fixedCliente) return; // no se puede cambiar en este modo
    setClienteSel(null);
    setValue('cliente_id', '', { shouldValidate: true });
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!isEdit && (!orgId || !userId)) {
      onError('No se ha podido determinar la organización del usuario.');
      return;
    }
    setSubmitting(true);
    try {
      if (target) {
        const patch = formValuesToInput(values);
        const { archivado: _omit, ...rest } = patch;
        void _omit;
        const updated = await updateMaquina(target.id, rest);
        onSaved(updated, 'update');
      } else {
        const input = formValuesToInput(values);
        const created = await createMaquina(input, orgId as string, userId as string);
        onSaved(created, 'create');
      }
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar la máquina.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={isEdit ? `Editar ${target?.marca ?? 'máquina'} ${target?.modelo ?? ''}` : 'Nueva máquina'}
      description={
        isEdit
          ? 'Actualiza los datos de la máquina.'
          : 'Registra una máquina y vincúlala a un cliente.'
      }
      size="xl"
    >
      <form onSubmit={onSubmit} className="space-y-6">
        {/* Cliente */}
        <section className="space-y-3">
          <SectionTitle>Cliente</SectionTitle>
          {clienteSel || clienteIdVal ? (
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-[var(--color-border)] bg-[var(--color-cream-2)]">
              <div className="w-9 h-9 rounded-full bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center font-bold text-sm">
                {(clienteSel?.razon_social ?? '?')[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-sm truncate">
                  {clienteSel?.razon_social ?? 'Cliente'}
                </div>
                {clienteSel?.cif && (
                  <div className="text-xs text-[var(--color-text-mute)] font-mono">{clienteSel.cif}</div>
                )}
              </div>
              {!fixedCliente && (
                <button
                  type="button"
                  onClick={clearCliente}
                  className="text-[var(--color-text-mute)] hover:text-[var(--color-text)] p-1"
                  aria-label="Quitar cliente"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-mute)]" />
              <input
                type="text"
                placeholder="Buscar por razón social o CIF…"
                value={clienteSearch}
                onChange={(e) => {
                  setClienteSearch(e.target.value);
                  setClienteSugOpen(true);
                }}
                onFocus={() => setClienteSugOpen(true)}
                className={`${baseInput} pl-9`}
              />
              {clienteSugOpen && clienteSugs.length > 0 && (
                <ul className="absolute z-10 mt-1 w-full max-h-56 overflow-auto card p-1 shadow-md">
                  {clienteSugs.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => selectCliente(c)}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-[var(--color-cream-2)] text-sm"
                      >
                        <div className="font-semibold truncate">{c.razon_social}</div>
                        {c.cif && (
                          <div className="text-xs text-[var(--color-text-mute)] font-mono">{c.cif}</div>
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {errors.cliente_id ? (
            <span className="block text-xs text-[var(--color-danger)]">{errors.cliente_id.message}</span>
          ) : null}
        </section>

        {/* Identificación */}
        <section className="space-y-4">
          <SectionTitle>Identificación</SectionTitle>
          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Marca" error={errors.marca?.message} required>
              <input
                type="text"
                className={inputCls(!!errors.marca)}
                placeholder="Ej. Mitsubishi"
                {...register('marca')}
              />
            </Field>
            <Field label="Modelo" error={errors.modelo?.message} required>
              <input
                type="text"
                className={inputCls(!!errors.modelo)}
                placeholder="Ej. PUHZ-RP200YKA"
                {...register('modelo')}
              />
            </Field>
          </div>
          <Field label="Nº de serie" error={errors.numero_serie?.message}>
            <input
              type="text"
              className={`${inputCls(!!errors.numero_serie)} font-mono`}
              placeholder="Opcional"
              {...register('numero_serie')}
            />
          </Field>
        </section>

        {/* Ubicación */}
        <section className="space-y-4">
          <SectionTitle>Ubicación</SectionTitle>
          <Field label="Ubicación dentro del inmueble" error={errors.ubicacion?.message}>
            <input
              type="text"
              className={inputCls(!!errors.ubicacion)}
              placeholder="Ej. Sala de calderas, planta -1"
              {...register('ubicacion')}
            />
          </Field>
          <Field label="Dirección" error={errors.direccion?.message} required>
            <input
              type="text"
              autoComplete="street-address"
              className={inputCls(!!errors.direccion)}
              placeholder="Calle, número, piso…"
              {...register('direccion')}
            />
          </Field>
          <div className="grid md:grid-cols-3 gap-4">
            <Field label="Código postal" error={errors.cp?.message}>
              <input
                type="text"
                inputMode="numeric"
                className={inputCls(!!errors.cp)}
                placeholder="08001"
                {...register('cp')}
              />
            </Field>
            <Field label="Población" error={errors.poblacion?.message} required>
              <input
                type="text"
                autoComplete="address-level2"
                className={inputCls(!!errors.poblacion)}
                {...register('poblacion')}
              />
            </Field>
          </div>
          <p className="text-xs text-[var(--color-text-mute)]">
            Por defecto se rellena con la dirección del cliente. Cámbiala si la máquina está en otra ubicación.
          </p>
        </section>

        {/* Mantenimiento */}
        <section className="space-y-4">
          <SectionTitle>Estado</SectionTitle>
          <Controller
            name="tiene_mantenimiento"
            control={control}
            render={({ field }) => (
              <label className="flex items-start gap-3 p-3 rounded-xl border border-[var(--color-border-2)] hover:border-[var(--color-brand-400)] cursor-pointer focus-ring transition-colors">
                <input
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 rounded border-[var(--color-border-2)] text-[var(--color-brand-600)] focus-ring"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                />
                <span className="flex-1">
                  <span className="block text-sm font-semibold">En contrato de mantenimiento</span>
                  <span className="block text-xs text-[var(--color-text-soft)] mt-0.5">
                    Si está marcado, los avisos sobre esta máquina se podrán crear con modalidad “Mantenimiento”.
                  </span>
                </span>
              </label>
            )}
          />
          <Field label="Notas" error={errors.notas?.message}>
            <textarea
              rows={3}
              className={`${inputCls(!!errors.notas)} resize-none`}
              placeholder="Observaciones internas, particularidades de la máquina…"
              {...register('notas')}
            />
          </Field>
        </section>

        {/* Acciones */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-sm font-semibold hover:bg-[var(--color-cream-2)] focus-ring disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting || (isEdit && !isDirty)}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" strokeWidth={2.5} />
            )}
            {isEdit ? 'Guardar cambios' : 'Crear máquina'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ── Helpers UI ───────────────────────────────────────────────────

const SectionTitle = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-xs uppercase tracking-wider font-semibold text-[var(--color-text-mute)]">
    {children}
  </h3>
);

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}

const Field = ({ label, error, required, children }: FieldProps) => (
  <label className="block">
    <span className="block text-sm font-semibold mb-1.5">
      {label}
      {required ? <span className="text-[var(--color-danger)] ml-0.5">*</span> : null}
    </span>
    {children}
    {error ? <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span> : null}
  </label>
);

const baseInput =
  'w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[var(--color-surface)] focus-ring transition-colors';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)]'
      : 'border-[var(--color-border-2)] hover:border-[var(--color-brand-400)]'
  }`;

export default MaquinaForm;
