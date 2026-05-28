import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Save } from 'lucide-react';
import Modal from './Modal';
import { editProfileSchema, ROLE_LABELS, ROLE_ORDER, type EditProfileValues } from './schemas';
import { updateProfile } from '../../lib/db/tecnicos';
import type { Profile, Role } from '../../types/database';

interface EditProfileModalProps {
  open: boolean;
  target: Profile | null;
  isAdmin: boolean;
  currentUserId: string | null;
  onClose: () => void;
  onSaved: (profile: Profile) => void;
  onError: (message: string) => void;
}

const EditProfileModal = ({
  open,
  target,
  isAdmin,
  currentUserId,
  onClose,
  onSaved,
  onError,
}: EditProfileModalProps) => {
  const [submitting, setSubmitting] = useState(false);
  const isSelf = !!target && !!currentUserId && target.id === currentUserId;
  const canEditRole = isAdmin && !isSelf;
  const canEditActivo = isAdmin && !isSelf;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      nombre: '',
      apellidos: '',
      telefono: '',
      role: 'tecnico',
      activo: true,
    },
  });

  // Rellenar valores cada vez que cambia el target / se abre el modal.
  useEffect(() => {
    if (!open || !target) return;
    reset({
      nombre: target.nombre,
      apellidos: target.apellidos ?? '',
      telefono: target.telefono ?? '',
      role: target.role,
      activo: target.activo,
    });
  }, [open, target, reset]);

  const activoValue = watch('activo');

  const onSubmit = handleSubmit(async (values) => {
    if (!target) return;
    setSubmitting(true);
    try {
      const patch: Parameters<typeof updateProfile>[1] = {
        nombre: values.nombre.trim(),
        apellidos: values.apellidos?.trim() ? values.apellidos.trim() : null,
        telefono: values.telefono?.trim() ? values.telefono.trim() : null,
      };
      if (canEditRole && values.role) patch.role = values.role;
      if (canEditActivo && typeof values.activo === 'boolean') patch.activo = values.activo;

      const updated = await updateProfile(target.id, patch);
      onSaved(updated);
      onClose();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo guardar el perfil.';
      onError(message);
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Modal
      open={open}
      onClose={submitting ? () => undefined : onClose}
      title={target ? `Editar a ${target.nombre}` : 'Editar miembro'}
      description={target?.email ?? undefined}
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <Field label="Nombre" error={errors.nombre?.message} required>
          <input
            type="text"
            autoComplete="given-name"
            className={inputCls(!!errors.nombre)}
            {...register('nombre')}
          />
        </Field>

        <Field label="Apellidos" error={errors.apellidos?.message}>
          <input
            type="text"
            autoComplete="family-name"
            className={inputCls(!!errors.apellidos)}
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
            {...register('telefono')}
          />
        </Field>

        {canEditRole ? (
          <Field label="Rol" error={errors.role?.message}>
            <select className={selectCls(!!errors.role)} {...register('role')}>
              {ROLE_ORDER.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <p className="text-xs text-[var(--color-text-mute)]">
            {isSelf
              ? 'No puedes cambiar tu propio rol.'
              : 'Sólo un administrador puede cambiar el rol.'}
          </p>
        )}

        {canEditActivo ? (
          <div className="flex items-center justify-between gap-4 p-3 rounded-xl card-soft">
            <div>
              <div className="text-sm font-semibold">Cuenta activa</div>
              <div className="text-xs text-[var(--color-text-soft)]">
                Si está desactivada, no podrá iniciar sesión.
              </div>
            </div>
            <Switch
              checked={!!activoValue}
              onChange={(v) => setValue('activo', v, { shouldDirty: true })}
              label="Cuenta activa"
            />
          </div>
        ) : null}

        <div className="flex items-center justify-end gap-2 pt-2">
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
            disabled={submitting || !isDirty}
            className="inline-flex items-center gap-2 brand-gradient text-white font-semibold px-5 py-2 rounded-xl shadow-sm hover:opacity-95 transition-opacity focus-ring disabled:opacity-60"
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
    </Modal>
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
  'w-full rounded-xl border px-3.5 py-2.5 text-sm bg-[var(--color-surface)] focus-ring transition-colors';

const inputCls = (hasError: boolean): string =>
  `${baseInput} ${
    hasError
      ? 'border-[var(--color-danger)]'
      : 'border-[var(--color-border-2)] hover:border-[var(--color-brand-400)]'
  }`;

const selectCls = inputCls;

interface SwitchProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}

const Switch = ({ checked, onChange, label }: SwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors focus-ring ${
      checked ? 'bg-[var(--color-brand-500)]' : 'bg-[var(--color-border-2)]'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform mt-0.5 ${
        checked ? 'translate-x-5' : 'translate-x-0.5'
      }`}
    />
  </button>
);

// `Role` se re-exporta para que consumidores externos puedan tipar handlers.
export type { Role };

export default EditProfileModal;
