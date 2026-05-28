import { useEffect, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Loader2, Save } from 'lucide-react';
import { orgDataSchema, type OrgDataValues } from './schemas';
import { updateOrganization } from '../../lib/db/organizations';
import { useAuthStore } from '../../store/authStore';
import type { Organization } from '../../types/database';

interface OrgDataCardProps {
  organization: Organization;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const toForm = (o: Organization): OrgDataValues => ({
  name: o.name,
  cif: o.cif ?? '',
  direccion: o.direccion ?? '',
  cp: o.cp ?? '',
  poblacion: o.poblacion ?? '',
  provincia: o.provincia ?? '',
  pais: o.pais || 'España',
  email_facturacion: o.email_facturacion ?? '',
  telefono: o.telefono ?? '',
  iban: o.iban ?? '',
  logo_url: o.logo_url ?? '',
  pie_factura: o.pie_factura ?? '',
});

const emptyToNull = (v: string | undefined): string | null => {
  if (v == null) return null;
  const t = v.trim();
  return t.length === 0 ? null : t;
};

const OrgDataCard = ({ organization, onSuccess, onError }: OrgDataCardProps) => {
  const setProfileAndOrg = useAuthStore((s) => s.setProfileAndOrg);
  const profile = useAuthStore((s) => s.profile);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<OrgDataValues>({
    resolver: zodResolver(orgDataSchema) as Resolver<OrgDataValues>,
    defaultValues: toForm(organization),
  });

  useEffect(() => {
    reset(toForm(organization));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [organization.id, organization.updated_at]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const patch: Parameters<typeof updateOrganization>[1] = {
        name: values.name.trim(),
        cif: values.cif.trim(),
        direccion: values.direccion.trim(),
        cp: values.cp.trim(),
        poblacion: values.poblacion.trim(),
        provincia: emptyToNull(values.provincia),
        pais: values.pais.trim() || 'España',
        email_facturacion: emptyToNull(values.email_facturacion),
        telefono: emptyToNull(values.telefono),
        iban: emptyToNull(values.iban)?.toUpperCase().replace(/\s+/g, '') ?? null,
        logo_url: emptyToNull(values.logo_url),
        pie_factura: emptyToNull(values.pie_factura),
      };
      const updated = await updateOrganization(organization.id, patch);
      setProfileAndOrg(profile, updated);
      reset(toForm(updated));
      onSuccess('Datos de la organización guardados.');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudieron guardar los datos.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <section className="card p-6 md:p-7">
      <div className="flex items-start gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-[var(--color-brand-100)] text-[var(--color-brand-700)] grid place-items-center shrink-0">
          <Building2 className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Datos fiscales de la organización</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Esta información aparece en cada factura. Los campos marcados son obligatorios
            para emitir facturas válidas.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        {/* Identidad */}
        <Block title="Identidad">
          <Field label="Razón social" error={errors.name?.message} required>
            <input
              type="text"
              autoComplete="organization"
              className={inputCls(!!errors.name)}
              placeholder="Mi Empresa S.L."
              disabled={submitting}
              {...register('name')}
            />
          </Field>
          <Field label="CIF / NIF" error={errors.cif?.message} required>
            <input
              type="text"
              autoComplete="off"
              className={inputCls(!!errors.cif)}
              placeholder="B12345678"
              disabled={submitting}
              {...register('cif')}
            />
          </Field>
        </Block>

        {/* Dirección fiscal */}
        <Block title="Dirección fiscal">
          <Field label="Dirección" error={errors.direccion?.message} required>
            <input
              type="text"
              autoComplete="street-address"
              className={inputCls(!!errors.direccion)}
              placeholder="Calle, número, piso…"
              disabled={submitting}
              {...register('direccion')}
            />
          </Field>
          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Código postal" error={errors.cp?.message} required>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="postal-code"
                className={inputCls(!!errors.cp)}
                placeholder="08001"
                disabled={submitting}
                {...register('cp')}
              />
            </Field>
            <Field label="Población" error={errors.poblacion?.message} required>
              <input
                type="text"
                autoComplete="address-level2"
                className={inputCls(!!errors.poblacion)}
                disabled={submitting}
                {...register('poblacion')}
              />
            </Field>
            <Field label="Provincia" error={errors.provincia?.message}>
              <input
                type="text"
                autoComplete="address-level1"
                className={inputCls(!!errors.provincia)}
                disabled={submitting}
                {...register('provincia')}
              />
            </Field>
          </div>
          <Field label="País" error={errors.pais?.message} required>
            <input
              type="text"
              autoComplete="country-name"
              className={inputCls(!!errors.pais)}
              disabled={submitting}
              {...register('pais')}
            />
          </Field>
        </Block>

        {/* Contacto facturación */}
        <Block title="Contacto de facturación">
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="Email de facturación" error={errors.email_facturacion?.message}>
              <input
                type="email"
                autoComplete="email"
                className={inputCls(!!errors.email_facturacion)}
                placeholder="facturacion@empresa.com"
                disabled={submitting}
                {...register('email_facturacion')}
              />
            </Field>
            <Field label="Teléfono" error={errors.telefono?.message}>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                className={inputCls(!!errors.telefono)}
                placeholder="+34 900 000 000"
                disabled={submitting}
                {...register('telefono')}
              />
            </Field>
          </div>
          <Field label="IBAN" error={errors.iban?.message}>
            <input
              type="text"
              className={`${inputCls(!!errors.iban)} font-mono`}
              placeholder="ES00 0000 0000 0000 0000 0000"
              disabled={submitting}
              {...register('iban')}
            />
          </Field>
        </Block>

        {/* Branding factura */}
        <Block title="Personalización de factura">
          <Field
            label="URL del logo"
            error={errors.logo_url?.message}
            hint="Imagen pública (PNG/JPG/SVG) que aparece en la cabecera de la factura."
          >
            <input
              type="url"
              className={inputCls(!!errors.logo_url)}
              placeholder="https://…"
              disabled={submitting}
              {...register('logo_url')}
            />
          </Field>
          <Field
            label="Pie de factura"
            error={errors.pie_factura?.message}
            hint="Texto al final del PDF (condiciones de pago, número de cuenta, agradecimiento…)."
          >
            <textarea
              rows={3}
              className={`${inputCls(!!errors.pie_factura)} resize-none`}
              placeholder="Pago por transferencia a IBAN …. En caso de impago se aplicarán intereses legales."
              disabled={submitting}
              {...register('pie_factura')}
            />
          </Field>
        </Block>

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

// ── Helpers UI ───────────────────────────────────────────────────

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="space-y-4">
    <h3 className="text-xs uppercase tracking-wider font-bold text-[var(--color-text-mute)]">
      {title}
    </h3>
    {children}
  </div>
);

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

export default OrgDataCard;
