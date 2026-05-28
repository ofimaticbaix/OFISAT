import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save, User } from 'lucide-react';
import { personalDataSchema, type PersonalDataValues } from './schemas';
import { updateProfile } from '../../lib/db/tecnicos';
import { useAuthStore } from '../../store/authStore';
import type { Profile } from '../../types/database';

interface PersonalDataCardProps {
  profile: Profile;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const PersonalDataCard = ({ profile, onSuccess, onError }: PersonalDataCardProps) => {
  const organization = useAuthStore((s) => s.organization);
  const setProfileAndOrg = useAuthStore((s) => s.setProfileAndOrg);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PersonalDataValues>({
    resolver: zodResolver(personalDataSchema),
    defaultValues: {
      nombre: profile.nombre,
      apellidos: profile.apellidos ?? '',
      telefono: profile.telefono ?? '',
    },
  });

  useEffect(() => {
    reset({
      nombre: profile.nombre,
      apellidos: profile.apellidos ?? '',
      telefono: profile.telefono ?? '',
    });
  }, [profile.id, profile.nombre, profile.apellidos, profile.telefono, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const patch: Parameters<typeof updateProfile>[1] = {
        nombre: values.nombre.trim(),
        apellidos: values.apellidos?.trim() ? values.apellidos.trim() : null,
        telefono: values.telefono?.trim() ? values.telefono.trim() : null,
      };
      const updated = await updateProfile(profile.id, patch);
      setProfileAndOrg(updated, organization);
      reset({
        nombre: updated.nombre,
        apellidos: updated.apellidos ?? '',
        telefono: updated.telefono ?? '',
      });
      onSuccess('Datos personales guardados.');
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
          <User className="w-5 h-5" strokeWidth={2.25} />
        </div>
        <div>
          <h2 className="text-lg font-bold">Datos personales</h2>
          <p className="text-sm text-[var(--color-text-soft)] mt-0.5">
            Tu nombre y datos de contacto.
          </p>
        </div>
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Nombre" error={errors.nombre?.message} required>
          <input
            type="text"
            autoComplete="given-name"
            className={inputCls(!!errors.nombre)}
            disabled={submitting}
            {...register('nombre')}
          />
        </Field>

        <Field label="Apellidos" error={errors.apellidos?.message}>
          <input
            type="text"
            autoComplete="family-name"
            className={inputCls(!!errors.apellidos)}
            disabled={submitting}
            {...register('apellidos')}
          />
        </Field>

        <Field label="Teléfono" error={errors.telefono?.message}>
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+34 600 000 000"
            className={inputCls(!!errors.telefono)}
            disabled={submitting}
            {...register('telefono')}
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
            Guardar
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

export default PersonalDataCard;
