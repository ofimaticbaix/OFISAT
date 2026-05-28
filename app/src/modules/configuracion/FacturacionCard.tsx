import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Hash, Loader2, Save } from 'lucide-react';
import { facturacionSchema, type FacturacionValues } from './schemas';
import { updateOrganization } from '../../lib/db/organizations';
import { useAuthStore } from '../../store/authStore';
import type { Organization } from '../../types/database';

interface FacturacionCardProps {
  organization: Organization;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const toForm = (o: Organization): FacturacionValues => ({
  avisos_serie_default: o.avisos_serie_default,
  facturas_serie_default: o.facturas_serie_default,
  facturas_iva_default: o.facturas_iva_default,
});

const FacturacionCard = ({ organization, onSuccess, onError }: FacturacionCardProps) => {
  const setProfileAndOrg = useAuthStore((s) => s.setProfileAndOrg);
  const profile = useAuthStore((s) => s.profile);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<FacturacionValues>({
    resolver: zodResolver(facturacionSchema) as Resolver<FacturacionValues>,
    defaultValues: toForm(organization),
  });

  useEffect(() => {
    reset(toForm(organization));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization.id, organization.updated_at]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const updated = await updateOrganization(organization.id, {
        avisos_serie_default: values.avisos_serie_default.trim().toUpperCase(),
        facturas_serie_default: values.facturas_serie_default.trim().toUpperCase(),
        facturas_iva_default: values.facturas_iva_default,
      });
      setProfileAndOrg(profile, updated);
      reset(toForm(updated));
      onSuccess('Configuración de facturación guardada.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudo guardar la configuración.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-info-soft)] text-[var(--color-info)] grid place-items-center shrink-0">
          <Hash className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Facturación</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Series de numeración e IVA por defecto. Las series ya emitidas no se modifican.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Serie por defecto — Avisos" error={errors.avisos_serie_default?.message} required>
            <input
              type="text"
              className={`${inputCls(!!errors.avisos_serie_default)} font-mono uppercase`}
              placeholder="A"
              maxLength={10}
              disabled={submitting}
              {...register('avisos_serie_default')}
            />
          </Field>
          <Field label="Serie por defecto — Facturas" error={errors.facturas_serie_default?.message} required>
            <input
              type="text"
              className={`${inputCls(!!errors.facturas_serie_default)} font-mono uppercase`}
              placeholder="F"
              maxLength={10}
              disabled={submitting}
              {...register('facturas_serie_default')}
            />
          </Field>
        </div>

        <Field
          label="IVA por defecto (%)"
          error={errors.facturas_iva_default?.message}
          hint="Se aplica a nuevas líneas de factura. Cada cliente puede tener su propio IVA en su ficha."
          required
        >
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            min={0}
            max={100}
            className={inputCls(!!errors.facturas_iva_default)}
            disabled={submitting}
            {...register('facturas_iva_default')}
          />
        </Field>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <button
            type="submit"
            disabled={submitting || !isDirty}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2.5 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" strokeWidth={2.5} />
            )}
            Guardar cambios
          </button>
        </div>
      </form>
    </section>
  );
};

// ── Helpers UI ──────────────────────────────────────────────────

interface FieldProps {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}

const Field = ({ label, error, required, hint, children }: FieldProps) => (
  <label className="block">
    <span className="block text-sm font-semibold mb-1.5">
      {label}
      {required ? <span className="text-[var(--color-danger)] ml-0.5">*</span> : null}
    </span>
    {children}
    {hint ? (
      <span className="block text-xs text-[var(--color-text-mute)] mt-1">{hint}</span>
    ) : null}
    {error ? (
      <span className="block text-xs text-[var(--color-danger)] mt-1">{error}</span>
    ) : null}
  </label>
);

const baseInput =
  'w-full px-4 py-3 border-2 rounded-xl bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)] disabled:opacity-60';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)] focus:border-[var(--color-danger)]'
      : 'border-stone-300 focus:border-[var(--color-brand-500)]'
  }`;

export default FacturacionCard;
