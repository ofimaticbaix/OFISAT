import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save } from 'lucide-react';
import Modal from './Modal';
import {
  clienteFormSchema,
  clienteToFormValues,
  DEFAULT_CLIENTE_FORM_VALUES,
  FORMA_PAGO_LABELS,
  FORMA_PAGO_VALUES,
  formValuesToInput,
  type ClienteFormValues,
} from './schemas';
import { createCliente, updateCliente } from '../../lib/db/clientes';
import type { Cliente } from '../../types/database';

interface ClienteFormProps {
  open: boolean;
  target: Cliente | null; // null = crear, Cliente = editar
  orgId: string | null;
  userId: string | null;
  onClose: () => void;
  onSaved: (cliente: Cliente, mode: 'create' | 'update') => void;
  onError: (message: string) => void;
}

const ClienteForm = ({
  open,
  target,
  orgId,
  userId,
  onClose,
  onSaved,
  onError,
}: ClienteFormProps) => {
  const isEdit = !!target;
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ClienteFormValues>({
    resolver: zodResolver(clienteFormSchema) as Resolver<ClienteFormValues>,
    defaultValues: DEFAULT_CLIENTE_FORM_VALUES,
  });

  // Resetear cuando se abre o cuando cambia el target
  useEffect(() => {
    if (!open) return;
    if (target) {
      reset(clienteToFormValues(target));
    } else {
      reset(DEFAULT_CLIENTE_FORM_VALUES);
    }
  }, [open, target, reset]);

  const onSubmit = handleSubmit(async (values) => {
    if (!isEdit && (!orgId || !userId)) {
      onError('No se ha podido determinar la organización del usuario.');
      return;
    }
    setSubmitting(true);
    try {
      if (target) {
        const patch = formValuesToInput(values);
        // No tocamos `archivado` en update — se gestiona aparte
        const { archivado: _omit, ...rest } = patch;
        void _omit;
        const updated = await updateCliente(target.id, rest);
        onSaved(updated, 'update');
      } else {
        const input = formValuesToInput(values);
        const created = await createCliente(input, orgId as string, userId as string);
        onSaved(created, 'create');
      }
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el cliente.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={isEdit ? `Editar ${target?.razon_social ?? 'cliente'}` : 'Nuevo cliente'}
      description={
        isEdit
          ? 'Actualiza los datos fiscales y comerciales del cliente.'
          : 'Crea un nuevo cliente para empezar a darle servicio.'
      }
      size="xl"
    >
      <form onSubmit={onSubmit} className="space-y-6">
        {/* Datos fiscales */}
        <section className="space-y-4">
          <SectionTitle>Datos fiscales</SectionTitle>

          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Razón social" error={errors.razon_social?.message} required>
              <input
                type="text"
                autoComplete="organization"
                className={inputCls(!!errors.razon_social)}
                placeholder="Mi Empresa S.L."
                {...register('razon_social')}
              />
            </Field>

            <Field label="CIF / NIF" error={errors.cif?.message} required>
              <input
                type="text"
                autoComplete="off"
                className={inputCls(!!errors.cif)}
                placeholder="B12345678"
                {...register('cif')}
              />
            </Field>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Contacto principal" error={errors.contacto_principal?.message}>
              <input
                type="text"
                autoComplete="name"
                className={inputCls(!!errors.contacto_principal)}
                placeholder="Nombre y apellidos"
                {...register('contacto_principal')}
              />
            </Field>

            <Field label="Email" error={errors.email?.message}>
              <input
                type="email"
                autoComplete="email"
                className={inputCls(!!errors.email)}
                placeholder="contacto@empresa.com"
                {...register('email')}
              />
            </Field>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Teléfono" error={errors.telefono?.message} required>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={inputCls(!!errors.telefono)}
                placeholder="+34 900 000 000"
                {...register('telefono')}
              />
            </Field>

            <Field label="Móvil" error={errors.movil?.message}>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={inputCls(!!errors.movil)}
                placeholder="+34 600 000 000"
                {...register('movil')}
              />
            </Field>

            <Field label="WhatsApp" error={errors.whatsapp?.message}>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="off"
                className={inputCls(!!errors.whatsapp)}
                placeholder="+34 600 000 000"
                {...register('whatsapp')}
              />
            </Field>

            <Field label="Otro teléfono" error={errors.telefono_otro?.message}>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="off"
                className={inputCls(!!errors.telefono_otro)}
                placeholder="+34 600 000 000"
                {...register('telefono_otro')}
              />
            </Field>
          </div>
        </section>

        {/* Dirección */}
        <section className="space-y-4">
          <SectionTitle>Dirección</SectionTitle>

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
            <Field label="Código postal" error={errors.cp?.message} required>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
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

            <Field label="Provincia" error={errors.provincia?.message}>
              <input
                type="text"
                autoComplete="address-level1"
                className={inputCls(!!errors.provincia)}
                {...register('provincia')}
              />
            </Field>
          </div>

          <Field label="País" error={errors.pais?.message}>
            <input
              type="text"
              autoComplete="country-name"
              className={inputCls(!!errors.pais)}
              {...register('pais')}
            />
          </Field>
        </section>

        {/* Datos comerciales */}
        <section className="space-y-4">
          <SectionTitle>Datos comerciales</SectionTitle>

          <div className="grid md:grid-cols-2 gap-4">
            <Field label="Forma de pago" error={errors.forma_pago?.message}>
              <select className={inputCls(!!errors.forma_pago)} {...register('forma_pago')}>
                {FORMA_PAGO_VALUES.map((v) => (
                  <option key={v} value={v}>
                    {FORMA_PAGO_LABELS[v]}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="IVA aplicable (%)" error={errors.iva_aplicable?.message}>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min={0}
                max={100}
                className={inputCls(!!errors.iva_aplicable)}
                {...register('iva_aplicable')}
              />
            </Field>
          </div>

          <label className="flex items-start gap-3 p-3 rounded-xl border border-[var(--color-border-2)] hover:border-[var(--color-brand-400)] cursor-pointer focus-ring transition-colors">
            <input
              type="checkbox"
              className="mt-0.5 w-4 h-4 rounded border-[var(--color-border-2)] text-[var(--color-brand-600)] focus-ring"
              {...register('tiene_mantenimiento')}
            />
            <span className="flex-1">
              <span className="block text-sm font-semibold">Contrato de mantenimiento</span>
              <span className="block text-xs text-[var(--color-text-soft)] mt-0.5">
                Si está marcado, los avisos nuevos para este cliente se crearán automáticamente con modalidad “Mantenimiento”.
              </span>
            </span>
          </label>

          <Field label="Notas" error={errors.notas?.message}>
            <textarea
              rows={3}
              className={`${inputCls(!!errors.notas)} resize-none`}
              placeholder="Observaciones internas, particularidades del cliente…"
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
            {isEdit ? 'Guardar cambios' : 'Crear cliente'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

// ── Helpers de UI locales ────────────────────────────────────────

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
    {error ? (
      <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span>
    ) : null}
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

export default ClienteForm;
