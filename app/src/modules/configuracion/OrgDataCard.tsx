import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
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
    resolver: zodResolver(orgDataSchema),
    defaultValues: {
      name: organization.name,
      cif: organization.cif ?? '',
    },
  });

  // Sincroniza el form si cambian los datos en el store (p.ej. otro tab).
  useEffect(() => {
    reset({
      name: organization.name,
      cif: organization.cif ?? '',
    });
  }, [organization.id, organization.name, organization.cif, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const patch: Parameters<typeof updateOrganization>[1] = {
        name: values.name.trim(),
        cif: values.cif?.trim() ? values.cif.trim() : null,
      };
      const updated = await updateOrganization(organization.id, patch);
      setProfileAndOrg(profile, updated);
      reset({ name: updated.name, cif: updated.cif ?? '' });
      onSuccess('Datos de la organización guardados.');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'No se pudieron guardar los datos.';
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
          <h2 className="text-lg font-bold">Datos de la organización</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Información fiscal que aparecerá en facturas y documentos.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nombre" error={errors.name?.message} required>
          <input
            type="text"
            autoComplete="organization"
            className={inputCls(!!errors.name)}
            placeholder="Mi Empresa S.L."
            disabled={submitting}
            {...register('name')}
          />
        </Field>

        <Field label="CIF / NIF" error={errors.cif?.message}>
          <input
            type="text"
            autoComplete="off"
            className={inputCls(!!errors.cif)}
            placeholder="B12345678"
            disabled={submitting}
            {...register('cif')}
          />
        </Field>

        <div className="flex items-center justify-end gap-2 pt-2">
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

// ── Helpers de UI locales ────────────────────────────────────────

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
  'w-full px-4 py-3 border-2 rounded-xl bg-[var(--color-surface)] placeholder:text-[var(--color-text-mute)] text-[var(--color-text)] shadow-sm transition-all hover:border-stone-400 focus:outline-none focus:ring-4 focus:ring-[var(--color-brand-100)] disabled:opacity-60';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)] focus:border-[var(--color-danger)]'
      : 'border-stone-300 focus:border-[var(--color-brand-500)]'
  }`;

export default OrgDataCard;
